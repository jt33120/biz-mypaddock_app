/**
 * LE PLAN DE SAISON, À SES BORDS — épiques 24 et 25.
 *
 * Un total faux ne fait rougir aucun écran : il rend un chiffre, simplement le
 * mauvais. On éprouve donc ici le dernier jour d'un tarif, la date réservée qui
 * se compterait deux fois, le lien coupé en route et l'agenda accentué.
 */
import {
  dejaConnue, direCeQuiManque, direCeQuiSePartage, direLaDate, direLePack, enDates, direLePrix, memeJour, montantDe, prixAu, reunir,
  sommer, totaliser, verifierPack, type DatePlan, type JourneeDuCarnet,
} from '../../src/plan/calcul'
import {
  ajouterJours, anneeAPreparer, capitale, caseDuJour, enCentimes, enSaisie, estUnJour, joursDe,
  joursDeLaSemaine, jourDuMois, jourLisible, plageLisible,
} from '../../src/plan/ecrit'
import {
  adresseSure, aPartager, ecrireFichier, ecrireFragment, lireFichier, lireFragment, DATES_MAX,
  type SaisonRecue,
} from '../../src/plan/lien'
import { circuitReconnu, ecrireAgenda, lireAgenda } from '../../src/plan/agenda'
import {
  CLE_PROVENANCE, lireProvenance, provenanceRetenue, retenirProvenance,
} from '../../src/plan/provenance'
import { estimer, montantsDeDepart, REPERES } from '../../src/plan/reperes'
import { auDepart, CLE_PAGE, relire } from '../../src/saison/memoire'
import GARAGE from '../../src/ecrans/Garage.tsx?raw'
import { doit, egal, vrai } from './outils'

const date = (x: Partial<DatePlan> = {}): DatePlan => ({
  id: 'd1', date: '2027-04-10', jours: 1, circuit: 'Nogaro', organisateur: null, etat: 'etude',
  prixCentimes: null, prixJusquau: null, prixEnsuiteCentimes: null, aCoteCentimes: null,
  lien: null, note: null, ...x,
})
const journee = (x: Partial<JourneeDuCarnet> = {}): JourneeDuCarnet => ({
  id: 'r1', date: '2027-04-10', circuit: 'Nogaro', engagementCentimes: null, autresCentimes: null, ...x,
})
const AVANT = '2026-12-25'
/** Les insécables se comparent comme des espaces : c'est la phrase qu'on éprouve. */
const lisse = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ')

export const essaisSaison = [

  /* ─── LES JOURS ────────────────────────────────────────────────────────── */
  doit('24.1 — un jour se lit en français, et l\'année n\'apparaît que lorsqu\'elle change', () => {
    egal(jourLisible('2027-04-10', 2027), 'sam. 10 avril')
    egal(jourLisible('2027-04-10', 2026), 'sam. 10 avril 2027')
    egal(jourDuMois('2027-05-01', 2027), '1er mai')
    egal(plageLisible('2027-04-10', 2, 2027), 'sam. 10 et dim. 11 avril')
    egal(plageLisible('2027-04-30', 2, 2027), 'ven. 30 avril et sam. 1er mai')
    egal(plageLisible('2027-04-09', 3, 2027), 'du ven. 9 au dim. 11 avril')
  }),
  doit('Livrée — la case dit le jour et le mois, la ligne dit les jours de la semaine', () => {
    egal(caseDuJour('2027-04-10'), { jour: '10', mois: 'avr.' })
    egal(caseDuJour('2027-06-26', 2), { jour: '26-27', mois: 'juin' })
    egal(caseDuJour('2027-04-30', 2), { jour: '30-1', mois: 'avr.' }, 'à cheval sur deux mois')
    egal([1, 2, 3].map((n) => joursDeLaSemaine('2027-04-09', n)), ['ven.', 'ven. et sam.', 'ven. à dim.'])
    egal([capitale('à l’étude'), capitale('réservée'), capitale('')], ['À l’étude', 'Réservée', ''])
  }),
  doit('24.1 — un montant enregistré revient à l\'identique dans son champ', () => {
    for (const c of [0, 5, 13500, 13550, 129999])
      egal(enCentimes(enSaisie(c)), c, `${c} centimes`)
    egal(enSaisie(null), '')
  }),
  doit('26.4 — sans date posée, la saison est celle d\'une place prise aujourd\'hui', () => {
    egal([anneeAPreparer('2026-07-14'), anneeAPreparer('2026-12-25'), anneeAPreparer('2027-01-02')], [2026, 2027, 2027])
  }),
  doit('24.1 — un jour qui n\'existe pas est refusé, et les jours s\'additionnent sans fuseau', () => {
    for (const j of ['2027-04-31', '2027-02-29', '2027-13-01', '2027-4-1', '', null, 20270410])
      vrai(!estUnJour(j), `${String(j)} passe pour un jour`)
    vrai(estUnJour('2028-02-29'), 'le 29 février 2028 existe')
    // La nuit du changement d'heure de mars : c'est là qu'un calcul en
    // millisecondes locales perd un jour.
    egal(ajouterJours('2027-03-27', 1), '2027-03-28')
    egal(joursDe('2027-12-31', 2), ['2027-12-31', '2028-01-01'])
  }),

  /* ─── LE PRIX DU JOUR — FR-65 ──────────────────────────────────────────── */
  doit('24.1 — un tarif vaut encore son dernier jour, et plus le lendemain', () => {
    const d = date({ prixCentimes: 13000, prixJusquau: '2027-02-26', prixEnsuiteCentimes: 16000 })
    egal(montantDe(prixAu(d, '2027-02-26')), 13000, 'le dernier jour')
    egal(montantDe(prixAu(d, '2027-02-27')), 16000, 'le lendemain')
    egal(lisse(direLePrix(prixAu(d, '2027-02-26'), 2027)), '130 € jusqu’au 26 février, puis 160 €.')
    egal(lisse(direLePrix(prixAu(d, '2027-02-27'), 2027)), '130 € jusqu’au 26 février, 160 € depuis.')
  }),
  doit('24.1 — un tarif périmé dont on ignore la suite n\'est plus un prix', () => {
    const d = date({ prixCentimes: 13000, prixJusquau: '2027-02-26' })
    egal(montantDe(prixAu(d, '2027-02-27')), null)
    egal(sommer(reunir([d], [], '2027-02-27')).sansPrix, 1, 'il ne se compte pas parmi ce qui manque')
    // Aucun compte à rebours, nulle part : un fait ne demande rien.
    for (const j of ['2027-02-01', '2027-02-26', '2027-03-15'])
      vrai(!/plus que|reste|encore|dans \d|vite|!/i.test(direLePrix(prixAu(d, j), 2027)),
        `« ${direLePrix(prixAu(d, j), 2027)} » presse le pilote`)
  }),

  /* ─── LE TOTAL ─────────────────────────────────────────────────────────── */
  doit('24.1 — une date sans prix compte dans les journées, jamais pour zéro euro', () => {
    const s = sommer(reunir([
      date({ id: 'a', prixCentimes: 13500 }), date({ id: 'b', date: '2027-05-15', jours: 2 }),
    ], [], AVANT))
    egal([s.dates, s.journees, s.inscriptionsCentimes, s.sansPrix], [2, 3, 13500, 1])
    egal(direCeQuiManque(s), '1 date sans prix')
    egal(direCeQuiManque(sommer(reunir([date({ prixCentimes: 0 })], [], AVANT))), null,
      'une journée offerte est un prix, pas un trou')
  }),
  doit('24.1 — le total se sépare entre réservé, retenu et à l\'étude, et les trois font le tout', () => {
    const t = totaliser(reunir([
      date({ id: 'a', etat: 'reservee', prixCentimes: 10000 }),
      date({ id: 'b', date: '2027-05-15', etat: 'retenue', prixCentimes: 20000, aCoteCentimes: 5000 }),
      date({ id: 'c', date: '2027-06-19', etat: 'etude', prixCentimes: 40000 }),
    ], [journee({ id: 'r9', date: '2027-07-03', engagementCentimes: 1000 })], AVANT))
    egal([t.acquise.totalCentimes, t.retenue.totalCentimes, t.etude.totalCentimes], [11000, 25000, 40000])
    egal(t.acquise.totalCentimes + t.retenue.totalCentimes + t.etude.totalCentimes, t.tout.totalCentimes)
    egal(t.tout.sansACote, 3)
  }),

  /* ─── UNE SAISON, UNE LISTE — AD-21 ────────────────────────────────────── */
  doit('24.4 — une date réservée puis portée au carnet ne se compte qu\'une fois', () => {
    const e = reunir(
      [date({ id: 'a', jours: 2, etat: 'reservee', prixCentimes: 27000 })],
      [journee({ id: 'r1', engagementCentimes: 27000 }), journee({ id: 'r2', date: '2027-04-11' })], AVANT)
    egal(e.length, 1, 'le week-end apparaît deux fois')
    egal(e[0].carnet.map((j) => j.id), ['r1', 'r2'])
    const s = sommer(e)
    egal([s.journees, s.totalCentimes, s.sansPrix], [2, 27000, 0])
  }),
  doit('24.4 — le carnet fait foi : le circuit roulé et le prix payé l\'emportent', () => {
    const e = reunir([date({ prixCentimes: 13000, organisateur: 'Club', etat: 'reservee' })],
      [journee({ circuit: 'Lédenon', engagementCentimes: 15000 })], '2027-06-01')
    egal(e.map((x) => [x.circuit, x.inscriptionCentimes, x.organisateur]), [['Lédenon', 15000, 'Club']])
    // Une place réservée n'est prise qu'une fois : la journée du bon circuit l'emporte.
    const deux = reunir([date({ prixCentimes: 13000, etat: 'reservee' })],
      [journee({ circuit: 'Lédenon' }), journee({ id: 'r2' })], '2027-06-01')
    egal(deux.map((x) => [x.circuit, x.inscriptionCentimes]).sort(), [['Lédenon', null], ['Nogaro', 13000]])
  }),
  doit('24.4 — deux projets le même jour : la journée roulée n\'en absorbe qu\'un, le bon', () => {
    const plan = [date({ id: 'a', circuit: 'Lédenon', etat: 'retenue' }), date({ id: 'b', circuit: 'Nogaro' })]
    const e = reunir(plan, [journee({ circuit: 'nogaro' })], AVANT)
    egal(e.find((x) => x.cle === 'b')?.carnet.length, 1, 'le circuit identique ne gagne pas')
    egal(e.find((x) => x.cle === 'a')?.carnet.length, 0)
    egal(memeJour(e.find((x) => x.cle === 'a')!, e).map((x) => x.cle), ['b'])
  }),
  doit('24.3 — ce que le total compte deux fois se dit', () => {
    const deux = [date({ id: 'a' }), date({ id: 'b', circuit: 'Lédenon' })]
    egal(direCeQuiSePartage(reunir(deux.slice(0, 1), [], AVANT)), null)
    egal(direCeQuiSePartage(reunir(deux, [], AVANT)),
      'Deux dates tombent le même jour : le total compte les deux.')
    egal(direCeQuiSePartage(reunir([...deux, date({ id: 'c', circuit: 'Albi' })], [], AVANT)),
      '3 dates partagent un jour avec une autre : le total les compte toutes.')
  }),
  doit('24.3 — une ligne s\'écoute en entier, chaque montant avec son objet', () => {
    const e = reunir([date({ etat: 'retenue', prixCentimes: 13500, prixJusquau: '2027-02-26' })], [], AVANT)
    egal(lisse(direLaDate(e[0], 2027)),
      'samedi 10 avril, Nogaro, retenue, inscription : 135 € jusqu’au 26 février.')
  }),
  doit('24.5 — ce qui sort suit le carnet, et une journée du carnet seule sort réservée', () => {
    const l = enDates(reunir(
      [date({ prixCentimes: 13000, organisateur: 'Club', note: 'box 3', etat: 'reservee' })],
      [journee({ circuit: 'Lédenon', engagementCentimes: 15000 }), journee({ id: 'r2', date: '2027-06-01' })], AVANT))
    egal(l.map((d) => [d.circuit, d.etat, d.prixCentimes, d.note]),
      [['Lédenon', 'reservee', 15000, 'box 3'], ['Nogaro', 'reservee', null, null]])
  }),
  doit('24.3 — une date passée jamais roulée reste dans la liste et sort du total', () => {
    const e = reunir([
      date({ id: 'a', prixCentimes: 13000 }),
      date({ id: 'b', date: '2027-05-15', prixCentimes: 9000, etat: 'reservee' }),
    ], [], '2027-06-01')
    egal(e.map((x) => x.passee), [true, true])
    // Réservée et jamais roulée : l'argent, lui, est bien parti.
    egal(sommer(e).totalCentimes, 9000)
  }),
  doit('24.3 — à côté : le prévu avant le jour, le réel après', () => {
    const plan = [date({ aCoteCentimes: 9000, etat: 'retenue' })]
    const carnet = [journee({ autresCentimes: 4000 })]
    egal(reunir(plan, carnet, AVANT)[0].aCoteCentimes, 9000, 'un premier plein efface le prévu')
    egal(reunir(plan, [journee({ autresCentimes: 11000 })], AVANT)[0].aCoteCentimes, 11000)
    egal(reunir(plan, carnet, '2027-06-01')[0].aCoteCentimes, 4000, 'le prévu survit au réel')
  }),
  doit('25.4 — une date déjà connue se reconnaît malgré l\'orthographe et le week-end', () => {
    const e = reunir([date({ circuit: 'Pau-Arnos', date: '2027-04-10', jours: 2 })], [], AVANT)
    vrai(dejaConnue({ date: '2027-04-11', jours: 1, circuit: 'pau arnos' }, e), 'le dimanche échappe')
    vrai(!dejaConnue({ date: '2027-04-11', jours: 1, circuit: 'Nogaro' }, e), 'un autre circuit est confondu')
    vrai(!dejaConnue({ date: '2027-04-12', jours: 1, circuit: 'Pau-Arnos' }, e), 'le lundi est confondu')
  }),

  /* ─── LE PACK — FR-69 ──────────────────────────────────────────────────── */
  doit('24.1 — le pack dit le coût à l\'unité, le sien, et son seuil', () => {
    const cinq = Array.from({ length: 5 }, () => ({ jours: 1, centimes: 13000 }))
    const pack = { prixCentimes: 78000, journees: 12 }
    const v = verifierPack(pack, cinq)!
    egal([v.journees, v.uniteCentimes, v.avecPackCentimes, v.seuil], [5, 65000, 78000, 6])
    egal(direLePack(v, pack).map(lisse), [
      'À l’unité, tes 5 journées coûtent 650 €. Avec le pack, 780 €.',
      'Il devient gagnant à partir de 6 journées ; tu en as 5.',
    ])
    // Il énonce, il ne vend pas : aucune phrase ne pousse à ajouter une date.
    vrai(!/ajoute|encore|manque|seulement|profite/i.test(direLePack(v, pack).join(' ')), 'le pack pousse')
  }),
  doit('24.1 — le pack ne se juge que sur des dates chiffrées, et paie ce qui dépasse', () => {
    egal(verifierPack({ prixCentimes: 60000, journees: 6 }, [{ jours: 1, centimes: null }]), null)
    const v = verifierPack({ prixCentimes: 40000, journees: 4 },
      [{ jours: 2, centimes: 27000 }, { jours: 4, centimes: 54000 }, { jours: 1, centimes: null }])!
    egal([v.journees, v.sansPrix], [6, 1])
    egal(v.avecPackCentimes, 40000 + 2 * 13500, 'les deux journées au-delà du pack sont offertes')
    egal(v.seuil, 3)
    egal(verifierPack({ prixCentimes: 90000, journees: 4 }, [{ jours: 1, centimes: 10000 }])!.seuil, null)
  }),

  /* ─── LE LIEN — AD-24 ──────────────────────────────────────────────────── */
  doit('25.2 — un lien rend exactement ce qu\'on y a mis, accents compris', () => {
    const s: SaisonRecue = {
      genre: 'organisateur', nom: 'Écurie de l’Été 🏁', annee: 2027, releveLe: '2026-12-25',
      site: 'https://exemple.fr/',
      dates: [
        { date: '2027-04-10', jours: 2, circuit: 'Lédenon', organisateur: null, prixCentimes: 27000,
          prixJusquau: '2027-02-26', prixEnsuiteCentimes: 31000, lien: 'https://exemple.fr/r/1' },
        { date: '2027-05-15', jours: 1, circuit: 'Alès', organisateur: 'Club', prixCentimes: null,
          prixJusquau: null, prixEnsuiteCentimes: null, lien: null },
      ],
    }
    const f = ecrireFragment(s)
    vrai(/^s=2\.[A-Za-z0-9_-]+$/.test(f), 'le fragment porte un caractère qu\'une messagerie coupe')
    egal(lireFragment('#' + f), { ok: true, saison: s })
    egal(lireFragment(`#autre=1&${f}`), { ok: true, saison: s })
    egal(lireFragment('#session'), null, 'une ancre ordinaire passe pour une saison')
    egal(lireFragment(''), null)
  }),
  doit('25.2 — un lien abîmé, vide ou d\'une autre version s\'annonce', () => {
    const bon = ecrireFragment({ genre: 'pilote', nom: null, annee: 2027, releveLe: null, site: null,
      dates: [{ date: '2027-04-10', jours: 1, circuit: 'Nogaro', organisateur: null, prixCentimes: null,
        prixJusquau: null, prixEnsuiteCentimes: null, lien: null }] })
    const raison = (f: string) => { const l = lireFragment(f); return l && !l.ok ? l.raison : l }
    egal(raison(bon.slice(0, -7)), 'abime')
    egal(raison('s=1.%%%'), 'abime')
    egal(raison('s=1.' + 'A'.repeat(30_000)), 'abime')
    egal(raison(bon.replace('s=2.', 's=3.')), 'version')
    const vide = 's=1.' + btoa(JSON.stringify({ g: 'p', a: 2027, d: [['demain', 1, 'Nogaro']] }))
      .replace(/=+$/, '')
    egal(raison(vide), 'vide')
    for (const x of ['null', '[]', '3', '{"g":"z","d":[]}', '{"g":"p","d":"x"}'])
      egal(raison('s=1.' + btoa(x).replace(/=+$/, '')), 'abime', x)
  }),
  doit('25.2 — un lien d\'avant la compression s\'ouvre toujours', () => {
    // Figé : c'est un lien tel qu'il circule, pas tel que le code d'aujourd'hui l'écrirait.
    const l = lireFragment('s=1.eyJnIjoibyIsImEiOjIwMjcsIm4iOiJDbHViIGTigJnDiXTDqSIsInIiOiIyMDI2LTEyLTI1IiwicyI6Imh0dHBzOi8vZXhlbXBsZS5mci8iLCJkIjpbWyIyMDI3LTA0LTEwIiwxLCJBbMOocyIsMCwxMzUwMCwiMjAyNy0wMy0xMCIsMTYwMDAsImh0dHBzOi8vZXhlbXBsZS5mci8xIl1dfQ')
    vrai(!!l && l.ok, 'un vieux lien ne s\'ouvre plus')
    egal([l.saison.nom, l.saison.dates.length, l.saison.dates[0].circuit, l.saison.dates[0].prixEnsuiteCentimes],
      ['Club d’Été', 1, 'Alès', 16000])
  }),
  doit('25.2 — le calendrier entier d\'un organisateur tient dans un lien court', () => {
    const s: SaisonRecue = {
      genre: 'organisateur', nom: 'Club', annee: 2027, releveLe: '2026-12-25', site: 'https://exemple.fr/',
      dates: Array.from({ length: DATES_MAX }, (_, i) => ({
        date: `2027-${String(3 + i % 8).padStart(2, '0')}-${String(1 + i % 28).padStart(2, '0')}`, jours: 1,
        circuit: ['Alès', 'Lédenon', 'Nogaro', 'Carole'][i % 4], organisateur: null, prixCentimes: 9900 + i * 100,
        prixJusquau: '2027-01-30', prixEnsuiteCentimes: 10900 + i * 100, lien: `https://exemple.fr/circuit/roulage?id=${800 + i}`,
      })).sort((a, b) => a.date.localeCompare(b.date)),
    }
    const f = ecrireFragment(s)
    vrai(f.length < 1500, `${f.length} caractères`)
    egal(lireFragment(f), { ok: true, saison: s })
  }),
  doit('25.2 — un lien qui se déplie en mégaoctets est abîmé, pas ouvert', () => {
    const f = ecrireFragment({ genre: 'pilote', nom: 'a'.repeat(5_000_000), annee: 2027, releveLe: null, site: null, dates: [] })
    vrai(f.length < 24_000, 'l\'essai ne passe plus la première borne')
    const l = lireFragment(f)
    egal(l && !l.ok ? l.raison : l, 'abime')
  }),
  doit('25.2 — un lien hostile ne passe aucune adresse, aucun montant ni aucun texte sans borne', () => {
    egal(adresseSure('javascript:alert(1)'), null)
    egal(adresseSure('http://exemple.fr/'), null)
    egal(adresseSure('https://moi:secret@exemple.fr/'), null)
    egal(adresseSure('https://exemple.fr/' + 'a'.repeat(400)), null)
    const hostile = btoa(JSON.stringify({ g: 'o', a: 99999, n: 'x\u202e\u0000y'.repeat(200), s: 'data:text/html,x',
      d: [['2027-04-10', 400, '<img src=x onerror=alert(1)>', 0, 1e12, '2027-99-99', -4, 'javascript:1'],
        ...Array.from({ length: 200 }, () => ['2027-04-10', 1, 'Nogaro'])] })
      .replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    const l = lireFragment('s=1.' + hostile)
    vrai(!!l && l.ok, 'le lien hostile aurait dû se lire, une fois nettoyé')
    const s = l.saison
    vrai(s.annee === 2027 && s.site === null, 'l\'année ou le site hostiles sont passés')
    vrai((s.nom?.length ?? 0) <= 60 && !/[\u202e\u0000]/.test(s.nom ?? ''), 'le nom n\'est pas borné')
    vrai(s.dates.length <= DATES_MAX, `${s.dates.length} dates acceptées`)
    egal([s.dates[0].jours, s.dates[0].prixCentimes, s.dates[0].prixJusquau, s.dates[0].lien], [1, null, null, null])
  }),
  doit('25.2 — ce qu\'un pilote partage ne dit ni ce qu\'il a payé, ni ses notes, ni son à-côté', () => {
    const s = aPartager([
      date({ id: 'a', etat: 'reservee', prixCentimes: 11111, note: 'chambre chez Paul', aCoteCentimes: 22222 }),
      date({ id: 'b', date: '2027-05-15', etat: 'retenue', prixCentimes: 13000, note: 'privé' }),
    ], ' Karim ', 2027)
    const brut = JSON.stringify(s)
    for (const secret of ['11111', '22222', 'Paul', 'privé', 'reservee', 'retenue'])
      vrai(!brut.includes(secret), `« ${secret} » part avec le lien`)
    egal([s.nom, s.dates[0].prixCentimes, s.dates[1].prixCentimes], ['Karim', null, 13000])
  }),
  doit('24.2 — un fichier de saison se relit à l\'identique, notes et états compris', () => {
    const d = date({ etat: 'retenue', prixCentimes: 13550, prixJusquau: '2027-02-26', prixEnsuiteCentimes: 16000,
      aCoteCentimes: 9000, organisateur: 'Club', note: 'dormir sur place', lien: 'https://exemple.fr/' })
    const lu = lireFichier(ecrireFichier([d], 2027))
    const { id: _id, ...attendu } = d
    egal(lu?.annee, 2027)
    egal(Object.entries(lu!.dates[0]).sort(), Object.entries(attendu).sort())
    egal(lireFichier('{"format":"autre","dates":[]}'), null)
    egal(lireFichier('pas du json'), null)
  }),

  /* ─── L'AGENDA — FR-72 ─────────────────────────────────────────────────── */
  doit('25.3 — l\'agenda porte des journées entières, et les tarifs seulement si on le demande', () => {
    const d = [date({ id: 'a', jours: 2, prixCentimes: 13000, prixJusquau: '2027-02-26', prixEnsuiteCentimes: 16000 }),
      date({ id: 'b', date: '2027-05-15', circuit: 'Lédenon' }), date({ id: 'c', date: '2027-06-19' })]
    const sans = ecrireAgenda(d, AVANT, false), avec = ecrireAgenda(d, AVANT, true)
    egal(sans.match(/BEGIN:VEVENT/g)?.length, 3)
    egal(avec.match(/BEGIN:VEVENT/g)?.length, 4)
    vrai(sans.includes('DTSTART;VALUE=DATE:20270410\r\nDTEND;VALUE=DATE:20270412'), 'le dimanche a disparu')
    vrai(/DTSTART;VALUE=DATE:20270226/.test(avec) && avec.includes('dernier jour à 130 €'), 'le tarif manque')
    // Aucune alarme : c'est l'agenda du pilote qui décide s'il sonne.
    vrai(!/VALARM|TRIGGER/.test(avec), 'l\'agenda sonne sans qu\'on l\'ait demandé')
    vrai(!/BEGIN:VEVENT/.test(ecrireAgenda([], AVANT, true)), 'une saison vide invente un événement')
  }),
  doit('25.3 — aucune ligne ne dépasse 75 octets, et aucun accent n\'est coupé', () => {
    const nom = 'Écurie des Très Longs Étés Pyrénéens à Côté du Château Fort, section ; Est'
    const s = ecrireAgenda([date({ organisateur: nom, circuit: 'Lédenon'.repeat(8) })], AVANT, false)
    for (const l of s.split('\r\n'))
      vrai(new TextEncoder().encode(l).length <= 75, `${new TextEncoder().encode(l).length} octets : ${l}`)
    vrai(s.replace(/\r\n /g, '').includes('Château Fort\\, section \\; Est'), 'le nom a perdu une lettre')
  }),
  doit('25.4 — un agenda se relit : week-ends, horaires, et le dentiste à part', () => {
    const relu = lireAgenda(ecrireAgenda([date({ jours: 2, circuit: 'Pau-Arnos' })], AVANT, true), AVANT)!
    egal(relu.map((d) => [d.date, d.jours, d.circuit, d.reconnue]), [['2027-04-10', 2, 'Pau-Arnos', true]])
    const google = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'DTSTART;TZID=Europe/Paris:20270515T080000',
      'DTEND;TZID=Europe/Paris:20270515T180000', 'SUMMARY:Trackday lé', ' denon avec le club', 'END:VEVENT',
      'BEGIN:VEVENT', 'DTSTART:20270601T090000', 'SUMMARY:Dentiste', 'END:VEVENT',
      'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:20200101', 'SUMMARY:Nogaro', 'END:VEVENT',
      'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:20270701', 'SUMMARY:Nogaro', 'STATUS:CANCELLED', 'END:VEVENT',
      'END:VCALENDAR'].join('\n')
    egal(lireAgenda(google, AVANT)!.map((d) => [d.date, d.jours, d.circuit, d.reconnue]),
      [['2027-05-15', 1, 'Lédenon', true], ['2027-06-01', 1, 'Dentiste', false]])
    egal(lireAgenda('{"pas":"un agenda"}', AVANT), null)
    // Finir à minuit, c'est finir la veille. Et le fuseau d'Outlook contient un deux-points.
    const autres = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'DTSTART:20270410T000000', 'DTEND:20270411T000000',
      'SUMMARY:Nogaro', 'END:VEVENT', 'BEGIN:VEVENT',
      'DTSTART;TZID="(UTC+01:00) Brussels, Paris":20270605T080000',
      'DTEND;TZID="(UTC+01:00) Brussels, Paris":20270606T180000', 'SUMMARY:Albi', 'END:VEVENT', 'END:VCALENDAR']
    egal(lireAgenda(autres.join('\n'), AVANT)!.map((d) => [d.date, d.jours, d.circuit]),
      [['2027-04-10', 1, 'Nogaro'], ['2027-06-05', 2, 'Albi']])
    egal(circuitReconnu('Journée Paul Ricard'), null, 'un alias se fait passer pour un nom')
  }),

  /* ─── LA PROVENANCE — AD-26 ────────────────────────────────────────────── */
  doit('26.5 — la première provenance gagne, et ne porte que deux mots', () => {
    const m = new Map<string, string>()
    const magasin = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }
    egal(retenirProvenance(magasin, '?utm_source=x'), null)
    egal(retenirProvenance(magasin, '?de=club-a&quoi=calendrier'), { de: 'club-a', quoi: 'calendrier' })
    egal(retenirProvenance(magasin, '?de=club-b'), { de: 'club-a', quoi: 'calendrier' }, 'la seconde a gagné')
    egal(provenanceRetenue(magasin), { de: 'club-a', quoi: 'calendrier' })
    vrai(CLE_PROVENANCE.startsWith('mypaddock.'), 'la clé échappe à l\'effacement du compte')
    for (const x of ['?de=moi@exemple.fr', '?de=Un%20Nom', '?de=' + 'a'.repeat(41), '?de=<b>'])
      egal(lireProvenance(x), null, x)
  }),

  /* ─── L'ESTIMATION D'UN INCONNU — FR-74 ────────────────────────────────── */
  doit('25.1 — un chiffre dès l\'ouverture, et il tombe dans ce qui se publie', () => {
    const e = estimer(montantsDeDepart(), 6)
    egal([e.journees, e.totalCentimes], [6, 255000])
    vrai(e.totalCentimes >= 250000 && e.totalCentimes <= 600000, 'le départ sort de la fourchette publiée')
    egal(e.nonComptes, ['nuit et repas', 'vidange et plaquettes'], 'un poste à zéro se fait passer pour gratuit')
    for (const r of REPERES) {
      vrai(r.fourchettes.length > 0 || r.departCentimes === 0, `${r.nom} : un montant sans source`)
      for (const f of r.fourchettes) vrai(f.source.url.startsWith('https://'), `${r.nom} : source sans adresse`)
    }
    egal(estimer(montantsDeDepart(), 0).totalCentimes, 0, 'une saison sans journée coûte des pneus')
  }),
  doit('25.1 — un vrai prix remplace le repère de sa date, et d\'elle seule', () => {
    const base = estimer(montantsDeDepart(), 6)
    const e = estimer(montantsDeDepart(), 6, [{ jours: 2, centimes: 20000 }, { jours: 1, centimes: null }])
    egal(e.parPoste.inscription, 20000 + 4 * 15000)
    egal(e.totalCentimes, base.totalCentimes - 10000)
    egal(estimer(montantsDeDepart(), 1, [{ jours: 2, centimes: null }]).journees, 2,
      'deux jours posés comptent pour un')
  }),
  doit('25.1 — ce que la page a rangé se relit avec méfiance', () => {
    vrai(CLE_PAGE.startsWith('mypaddock.'), 'la clé échappe à l\'effacement du compte')
    for (const x of [null, '', 'abc', '[]', '{"montants":null,"dates":7}', '{"journees":0}', '{"journees":1e9}'])
      egal(relire(x), auDepart(), String(x))
    const r = relire(JSON.stringify({
      montants: { inscription: 12000, trajet: -5, essence: '60', inconnu: 4 }, journees: 9,
      dates: [
        { date: '2027-04-10', jours: 2, circuit: 'Nogaro', prixCentimes: 27000, lien: 'javascript:alert(1)' },
        { date: '2027-02-30', jours: 1, circuit: 'Nogaro' }, { date: '2027-05-01', jours: 1, circuit: ' ' }, null,
      ],
    }))
    egal([r.montants.inscription, r.montants.trajet, r.montants.essence, r.journees], [12000, 9000, 6000, 9])
    egal(Object.keys(r.montants).sort(), REPERES.map((x) => x.cle).sort(), 'un poste inconnu est entré')
    egal(r.dates.map((d) => [d.date, d.prixCentimes, d.lien]), [['2027-04-10', 27000, null]])
  }),

  /* ─── CE QUI N'EST PAS À LUI — FR-79 ───────────────────────────────────── */
  doit('26.2 — la moto et la saison du fondateur ne se proposent que derrière REPRISE_PERSO', () => {
    // Le banc se construit avec ce réglage ouvert : aucun essai de bout en bout ne
    // verrait la proposition revenir chez un inconnu.
    for (const geste of ['importerCbr', 'importerSaison']) {
      const appels = GARAGE.split(`void ${geste}()`).length - 1
      const gardes = GARAGE.match(new RegExp(
        String.raw`\{REPRISE_PERSO && <[^{}]*onClick=\{\(\) => void ${geste}\(\)\}`, 'g'))?.length ?? 0
      egal([appels, gardes], [1, 1], geste)
    }
  }),
]
