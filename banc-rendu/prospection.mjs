// LA TROUSSE DE PROSPECTION — épique 27.
//
// Ce que cet essai protège, dans l'ordre d'importance :
//
//   ① AUCUN CONTACT DANS UN DÉPÔT PUBLIC. Une adresse poussée ne se rappelle pas.
//   ② LE CONTRÔLE REFUSE. Chaque règle est éprouvée sur un message juste auquel on
//     retire une chose : un contrôle qui laisse tout passer reste vert, lui aussi.
//   ③ LE LIEN DIT EXACTEMENT LE TABLEAU.
//   ④ LES MODÈLES PASSENT LEUR PROPRE CONTRÔLE.
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { lireFragment } from '../src/plan/lien.ts'
import { ajouterJours } from '../src/plan/ecrit.ts'
import { fabriquer, lireTableau } from '../scripts/prospection/lien.mjs'
import { controler, controlerLeLot, controlerTout, lireBrouillon, lireJournal, lireOpposition } from '../scripts/prospection/verifier.mjs'

const rates = []
const dire = (quoi, ok, detail = '') => {
  console.log(ok ? '  ok ' : '  ÉCHEC', quoi, detail && !ok ? `— ${detail}` : '')
  if (!ok) rates.push(quoi)
}
const egal = (quoi, a, b) => dire(quoi, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`)
const refuse = (quoi, faire, motif) => {
  try { faire(); dire(quoi, false, 'accepté') } catch (e) { dire(quoi, motif.test(e.message), e.message) }
}

const JOUR = '2027-01-12'

/* ─── ① RIEN DE PRIVÉ ──────────────────────────────────────────────────────── */
console.log('\n── Rien de privé dans le dépôt')
const suivis = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean)
egal('aucun journal, aucune liste, aucun brouillon versionné',
  suivis.filter((f) => /(^|\/)(journal\.csv|opposition\.txt|reglages\.json|brouillons\/|contacts?[^/]*\.(csv|json|md|xlsx?))/i.test(f)), [])
// Le second motif est la fonderie d'une police, citée pour sa licence depuis août.
const EXEMPLES = /@([\w-]+\.)*(exemple|example)\.(fr|com|org)$|@example\.|\.invalid$|octotypeone@gmail\.com$/
const adresses = suivis.filter((f) => /^(\.claude\/skills\/prospection|scripts\/prospection|_bmad-output|src\/saison)\//.test(f))
  .flatMap((f) => (readFileSync(f, 'utf8').match(/[\w.%+-]+@[\w-]+(\.[\w-]+)+/g) ?? []).map((a) => `${f} : ${a}`))
  .filter((l) => !EXEMPLES.test(l))
egal('aucune adresse réelle dans la méthode ni dans les documents', adresses, [])

/* ─── ② LA FABRIQUE ────────────────────────────────────────────────────────── */
console.log('\n── Le tableau devient un lien')
const TABLEAU = [
  'date;jours;circuit;prix;prix_jusquau;prix_ensuite;lien',
  '05/06/2027;2;Lédenon;299 €;;;',
  '2027-04-10;1;"Nogaro; grand circuit";135;10/03/2027;160,50;https://club-exemple.fr/nogaro',
  '18/09/2027;;Pau-Arnos;;;;',
].join('\r\n')
const dates = lireTableau('\uFEFF' + TABLEAU)
egal('les dates françaises, les guillemets et les euros se lisent', dates.map((d) => [d.date, d.jours, d.circuit, d.prixCentimes, d.prixJusquau, d.prixEnsuiteCentimes]), [
  ['2027-04-10', 1, 'Nogaro; grand circuit', 13500, '2027-03-10', 16050],
  ['2027-06-05', 2, 'Lédenon', 29900, null, null],
  ['2027-09-18', 1, 'Pau-Arnos', null, null, null],
])
const QUI = { nom: 'Club Exemple', cle: 'club-exemple', site: 'https://club-exemple.fr/', domaine: 'carnet.example', releveLe: '2027-01-10' }
const lien = fabriquer({ dates, ...QUI })
const relu = lireFragment(new URL(lien).hash)
egal('le lien s\'ouvre sur exactement ces journées', relu.ok && relu.saison.dates, dates)
dire('il porte sa provenance', lien.startsWith('https://carnet.example/saison?de=club-exemple&quoi=calendrier#s=2.'))
const entete = 'date;circuit;prix\n'
refuse('une date impossible nomme sa ligne', () => lireTableau(entete + '10/04/2027;Nogaro;1\n31/02/2027;Nogaro;1'), /ligne 3 .*31\/02\/2027/)
refuse('un prix illisible aussi', () => lireTableau(entete + '10/04/2027;Nogaro;env. 130'), /ligne 2 .*prix/)
refuse('une colonne inconnue se dit', () => lireTableau('date;circuit;tarif\n10/04/2027;Nogaro;1'), /tarif/)
refuse('un tarif d\'après sans bascule', () => lireTableau('date;circuit;prix;prix_ensuite\n10/04/2027;Nogaro;1;2'), /bascule/)
refuse('deux années dans un lien', () => fabriquer({ ...QUI, dates: lireTableau(entete + '10/04/2027;Nogaro;1\n10/04/2028;Nogaro;1') }), /plusieurs années/)
refuse('plus de soixante dates', () => fabriquer({ ...QUI, dates: Array.from({ length: 61 }, () => dates[0]) }), /60 au plus/)
refuse('un nom que le lien couperait', () => fabriquer({ ...QUI, dates, nom: 'x'.repeat(61) }), /exactement/)
refuse('une clé qui porterait une adresse', () => fabriquer({ ...QUI, dates, cle: 'contact@club' }), /mot court/)

/* ─── ③ LE CONTRÔLE ────────────────────────────────────────────────────────── */
console.log('\n── Le contrôle')
const REGLAGES = {
  nom_public: 'Le Carnet', domaine: 'carnet.example', expediteur: { nom: 'Camille Exemple', adresse: 'camille@carnet.example' },
  plafond_du_jour: 5, delai_de_relance_jours: 10, releve_max_jours: 30, arret: { messages: 40, diffusions: 2 },
}
const MESSAGES = readFileSync('.claude/skills/prospection/references/messages.md', 'utf8')
const modele = (nom) => MESSAGES.match(new RegExp('```' + nom + '\\n([\\s\\S]*?)```'))[1]
const BLANCS = {
  adresse: 'contact@club-exemple.fr', organisation: 'Club Exemple', cle: 'club-exemple', site: 'https://club-exemple.fr/',
  page_contact: 'https://www.club-exemple.fr/contact', annee: '2027', n: '3', lien, releve: '10 janvier',
  phrase_pour_lui: 'Votre tarif de Nogaro change le 10 mars : la page montre les deux.', date_premier: '2 janvier',
  expediteur: 'Camille Exemple', nom_public: 'Le Carnet', adresse_expediteur: 'camille@carnet.example',
}
const remplir = (nom, x = {}) => lireBrouillon(modele(nom).replace(/\{\{(\w+)\}\}/g, (t, c) => ({ ...BLANCS, ...x })[c] ?? t))
const contexte = (x = {}) => ({ reglages: REGLAGES, journal: [], opposition: [], jour: JOUR, ...x })
const envoi = (x = {}) => ({ date: '2027-01-02', organisation: 'Club Exemple', adresse: 'contact@club-exemple.fr', cle: 'club-exemple', genre: 'premier', reponse: '', diffuse: false, ...x })

const bon = remplir('premier')
egal('le modèle, rempli, passe sans une remarque', controler(bon, contexte()), { refus: [], aRelire: [] })
egal('la relance aussi, dix jours après', controler(remplir('relance'), contexte({ journal: [envoi()] })), { refus: [], aRelire: [] })

const corps = (f) => ({ ...bon, corps: f(bon.corps) })
const autre = (x) => corps((c) => c.replace(lien, x))
for (const [quoi, brouillon, motif, cx] of [
  ['sans moyen de refuser', corps((c) => c.replace(/Si ça ne vous.*\n/, '')), /comment refuser/],
  ['sans engagement à ne plus écrire', corps((c) => c.replace(' : je ne vous réécrirai pas', '')), /comment refuser/],
  ['sans dire qui écrit', corps((c) => c.replace('Camille Exemple', '')), /qui écrit/],
  ['sans nommer le produit', corps((c) => c.replace('Le Carnet', '')), /produit/],
  ['sans dire d\'où vient l\'adresse', corps((c) => c.replace('viennent de votre site', 'sont là')), /d'où viennent/],
  ['vers une adresse opposée', bon, /plus/, { opposition: ['contact@club-exemple.fr'] }],
  ['vers un domaine opposé', bon, /plus/, { opposition: ['@club-exemple.fr'] }],
  ['vers qui a déjà dit non, même à une autre adresse', bon, /déjà dit non/, { journal: [envoi({ adresse: 'asso@club-exemple.fr', reponse: 'refus' })] }],
  ['vers un domaine opposé écrit sans @', bon, /plus/, { opposition: lireOpposition('club-exemple.fr') }],
  ['vers une boîte d\'un sous-domaine opposé', { ...bon, a: 'contact@mail.club-exemple.fr' }, /plus/, { opposition: ['@club-exemple.fr'] }],
  ['vers qui a dit non, par une autre boîte et une autre clé', { ...bon, a: 'info@club-exemple.fr', cle: 'club-ex' }, /déjà dit non/, { journal: [envoi({ organisation: 'Le Club', reponse: 'refus' })] }],
  ['vers le même club sous un autre domaine', bon, /déjà écrit/, { journal: [envoi({ adresse: 'x@ailleurs.example', cle: 'autre' })] }],
  ['deux premiers messages', bon, /déjà écrit le 2027-01-02/, { journal: [envoi()] }],
  ['une relance trop tôt', remplir('relance'), /moins de 10 jours/, { journal: [envoi({ date: '2027-01-05' })] }],
  ['une seconde relance', remplir('relance'), /déjà relancé/, { journal: [envoi(), envoi({ genre: 'relance' })] }],
  ['une relance à qui a répondu', remplir('relance'), /il a répondu/, { journal: [envoi({ reponse: 'question' })] }],
  ['une relance sans premier message', remplir('relance'), /sans premier message/],
  ['une adresse sans source', { ...bon, source: '' }, /page où l'adresse/],
  ['une source qui n\'est pas chez lui', { ...bon, source: 'https://annuaire.example/club' }, /ne vient pas du site/],
  ['une promesse', corps((c) => c + '\nDes inscriptions garanties.'), /promesse de résultat/],
  ['un superlatif', corps((c) => c + '\nLe meilleur outil.'), /superlatif/],
  ['le mot trackday', corps((c) => c + '\nVos trackdays.'), /trackday/],
  ['une audience', corps((c) => c + '\nDéjà 6 000 pilotes.'), /audience/],
  ['une urgence', corps((c) => c + '\nPlus que 3 jours.'), /urgence/],
  ['un partenariat', corps((c) => c + '\nEn partenariat avec le circuit.'), /partenariat/],
  ['une promesse de prix', corps((c) => c + '\nGratuit à vie.'), /prix de demain/],
  ['un message trop long', corps((c) => c + ' mot'.repeat(80)), /mots/],
  ['un objet qui imite une réponse', { ...bon, objet: 'Re: vos journées' }, /imite/],
  ['un blanc oublié', remplir('premier', { phrase_pour_lui: '{{phrase_pour_lui}}' }), /blanc/],
  ['un lien vers un tiers', corps((c) => c + '\nhttps://bit.ly/x'), /ailleurs : bit\.ly/],
  ['un lien vers un tiers, sans https', corps((c) => c + '\nVoir www.autre-site.fr.'), /ailleurs : autre-site\.fr/],
  ['un raccourci nu', corps((c) => c + '\nbit.ly/x'), /ailleurs : bit\.ly/],
  ['un lien en capitales', corps((c) => c + '\nHTTPS://AUTRE.FR/x'), /ailleurs : autre\.fr/],
  ['un superlatif au pluriel', corps((c) => c + '\nLes meilleurs outils, numéro 1.'), /superlatif/],
  ['une promesse de prix au féminin', corps((c) => c + '\nGratuite à vie.'), /prix de demain/],
  ['une lettre cyrillique', corps((c) => c + '\nUn résultat gаranti.'), /autre alphabet/],
  ['aucun lien', autre(''), /ne porte pas la page/],
  ['un lien coupé', autre(lien.slice(0, 120)), /ne s'ouvre pas/],
  ['les dates d\'un autre', autre(fabriquer({ dates, ...QUI, nom: 'Autre Club' })), /« Autre Club »/],
  ['une provenance fausse', autre(fabriquer({ dates, ...QUI, cle: 'autre-club' })), /provenance/],
  ['des prix trop vieux', autre(fabriquer({ dates, ...QUI, releveLe: '2026-12-01' })), /trop longtemps/],
  ['des dates passées', bon, /passées/, { jour: '2027-10-01' }],
  ['un fichier sans en-tête', lireBrouillon('Bonjour'), /en-tête/],
]) {
  const { refus } = controler(brouillon, contexte(cx))
  dire(`refusé : ${quoi}`, refus.some((r) => motif.test(r)), refus.join(' | ') || 'accepté')
}
for (const [quoi, x, motif] of [
  ['une boîte de particulier', { a: 'contact@gmail.com' }, /boîte de particulier/],
  ['une adresse nominative', { a: 'jean.exemple@club-exemple.fr' }, /nominative/],
]) {
  const { refus, aRelire } = controler({ ...bon, ...x }, contexte())
  dire(`à relire, sans refuser : ${quoi}`, !refus.length && aRelire.some((r) => motif.test(r)), [...refus, ...aRelire].join(' | '))
}

console.log('\n── Le lot')
egal('des réglages en règle laissent passer', controlerLeLot(contexte()), [])
const modeleReglages = JSON.parse(readFileSync('.claude/skills/prospection/references/reglages.exemple.json', 'utf8'))
dire('le modèle vide bloque tout : les décisions d\'abord', controlerLeLot(contexte({ reglages: modeleReglages })).length === 3,
  controlerLeLot(contexte({ reglages: modeleReglages })).join(' | '))
dire('l\'adresse provisoire de l\'hébergeur ne passe pas pour un domaine',
  controlerLeLot(contexte({ reglages: { ...REGLAGES, domaine: 'x.vercel.app' } })).length === 1)
const quarante = Array.from({ length: 40 }, (_, i) => envoi({ organisation: `Club c${i}`, cle: `c${i}`, adresse: `contact@c${i}.example`, diffuse: i === 0 }))
dire('quarante messages, un seul qui diffuse : on arrête', controlerLeLot(contexte({ journal: quarante })).some((l) => /règle d'arrêt atteinte : 40 messages, 1/.test(l)))
egal('à deux, on continue', controlerLeLot(contexte({ journal: quarante.map((l, i) => ({ ...l, diffuse: i < 2 })) })), [])
const lot = (n) => Array.from({ length: n }, (_, i) => ({ fichier: `${i}.md`, brouillon: remplir('premier', {
  organisation: `Club ${i}`, adresse: `contact@club${i}.example`, cle: `club-${i}`, site: `https://club${i}.example/`, page_contact: `https://club${i}.example/contact`,
  lien: fabriquer({ dates, ...QUI, nom: `Club ${i}`, cle: `club-${i}` }) }) }))
const acceptes = (r) => r.messages.filter((m) => !m.refus.length).length
egal('cinq par jour, pas un de plus', acceptes(controlerTout(lot(7), contexte())), 5)
egal('ce qui est déjà parti aujourd\'hui compte', acceptes(controlerTout(lot(7), contexte({ journal: quarante.slice(0, 3).map((l) => ({ ...l, date: JOUR })) }))), 2)
egal('à deux messages de la règle d\'arrêt, deux partent, pas cinq',
  acceptes(controlerTout(lot(5), contexte({ journal: quarante.slice(0, 38) }))), 2)
egal('deux brouillons pour la même adresse : un seul', acceptes(controlerTout([lot(1)[0], lot(1)[0]], contexte())), 1)

/* ─── ④ LES COMMANDES ──────────────────────────────────────────────────────── */
console.log('\n── En ligne de commande')
const prive = mkdtempSync(join(tmpdir(), 'prospection-'))
const jouer = (script, ...args) => spawnSync('node', ['--no-warnings', `scripts/prospection/${script}.mjs`, ...args], { encoding: 'utf8' })
try {
  mkdirSync(join(prive, 'brouillons'))
  writeFileSync(join(prive, 'dates.csv'), TABLEAU)
  writeFileSync(join(prive, 'reglages.json'), JSON.stringify(REGLAGES))
  const f = jouer('lien', join(prive, 'dates.csv'), '--nom', 'Club Exemple', '--cle', 'club-exemple', '--site', 'https://club-exemple.fr', '--domaine', 'carnet.example', '--releve', '2027-01-10')
  egal('la fabrique rend le lien, et lui seul', [f.status, f.stdout.trim()], [0, lien])
  const TITRES = 'date;organisation;adresse;cle;genre;reponse;diffuse\n'
  const verifie = () => jouer('verifier', prive, '--jour', JOUR)
  dire('sans journal, rien ne se contrôle', /il manque journal\.csv/.test(verifie().stderr))
  writeFileSync(join(prive, 'journal.csv'), TITRES)
  dire('sans liste d\'opposition non plus', /il manque opposition\.txt/.test(verifie().stderr))
  writeFileSync(join(prive, 'opposition.txt'), '')
  writeFileSync(join(prive, 'brouillons', 'club.md'), modele('premier').replace(/\{\{(\w+)\}\}/g, (_, c) => BLANCS[c]))
  const ok = jouer('verifier', prive, '--jour', JOUR)
  dire('un lot juste rend 0, et dit qui envoie', ok.status === 0 && ok.stdout.includes('C\'est toi qui envoies'), ok.stdout + ok.stderr)
  writeFileSync(join(prive, 'opposition.txt'), '# dit non le 3 janvier\ncontact@club-exemple.fr\n')
  const non = jouer('verifier', prive, '--jour', JOUR)
  dire('un refus rend 1, avec la raison', non.status === 1 && /refusé : cette adresse a demandé/.test(non.stdout), non.stdout + non.stderr)
  writeFileSync(join(prive, 'opposition.txt'), '')
  writeFileSync(join(prive, 'journal.csv'), 'date;organisation;adresse;cle;genre;reponse;diffuse\n2027-01-02;Club Exemple;Contact@Club-Exemple.fr;club-exemple;premier;refus;\n')
  dire('le journal se lit', jouer('verifier', prive, '--jour', JOUR).stdout.includes('a déjà dit non'))
  writeFileSync(join(prive, 'journal.csv'), '2027-01-02;Club;contact@club.example;club;premier;;\n')
  dire('un journal sans titres s\'arrête : sa première ligne se perdait', /commence par la ligne/.test(verifie().stderr))
  writeFileSync(join(prive, 'journal.csv'), TITRES + '12/01/2027;Club;contact@club.example;club;premier;;\n')
  dire('une date française aussi : le plafond comptait zéro', /ligne 2 .*AAAA-MM-JJ/.test(verifie().stderr))
  const dedans = jouer('verifier', 'banc-rendu')
  dire('un dossier du dépôt est refusé', dedans.status === 1 && dedans.stderr.includes('public'))
} finally { rmSync(prive, { recursive: true, force: true }) }
egal('les lectures tiennent sur du vide', [lireJournal('date;organisation;adresse;cle;genre;reponse;diffuse\n'), lireOpposition('\n#x\n')], [[], []])
egal('et la date du jour suit le calendrier', ajouterJours('2027-02-27', 3), '2027-03-02')

console.log(rates.length ? `\n✗ ${rates.length} vérification(s) en échec` : '\n✓ la prospection prépare, contrôle, et n\'envoie rien')
process.exit(rates.length ? 1 : 0)
