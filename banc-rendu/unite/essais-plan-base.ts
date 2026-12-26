/**
 * LE PLAN DE SAISON SUR UNE VRAIE BASE — épique 24.
 *
 * Les autres essais donnent une fausse base aux fonctions. Ici c'est le vrai
 * SQLite du produit, sur un fichier à part : ce qu'on veut savoir — combien de
 * journées, combien de dépenses, ce qui part en file d'envoi — se lit dans les
 * tables, pas dans une imitation.
 */
import type { PowerSyncDatabase } from '@powersync/web'
import { composer } from '../../src/db/emporter'
import { horsDesJournees } from '../../src/db/budget'
import { creerDepense, creerMachine, creerRoulage, modifierRoulage } from '../../src/db/depot'
import { horlogeEnVue, poserHorloge } from '../../src/db/usure'
import { ouvrirBase } from '../../src/db/powersync'
import {
  anneeAffichee, anneesAVenir, changerDate, demenager, dernierACote, lireDate, lireDates, lireSaison, poserDate,
  garderDates, prochaineAuPlan, reserver, retirerDate, suivreLaJournee, type SaisieDate,
} from '../../src/db/plan'
import { sourceAccueil } from '../../src/db/accueil'
import { PLAN_SYNCHRONISE } from '../../src/product'
import { doit, egal, vrai } from './outils'

const TABLE = PLAN_SYNCHRONISE ? 'plan_journee' : 'plan_journee_local'
const JOUR = '2027-01-10'

let base: PowerSyncDatabase | null = null
/** La même base pour tous, vidée avant chacun : l'ouvrir coûte plus que l'essai. */
const vide = async (): Promise<PowerSyncDatabase> => {
  if (!base) { base = ouvrirBase('banc-unitaire.db'); await base.init() }
  await base.disconnectAndClear()
  return base
}

const saisie = (x: Partial<SaisieDate> = {}): SaisieDate => ({
  date: '2027-04-10', jours: 1, circuit: 'Nogaro', organisateur: null, etat: 'etude',
  prixCentimes: null, prixJusquau: null, prixEnsuiteCentimes: null, aCoteCentimes: null,
  lien: null, note: null, ...x,
})
const compter = async (db: PowerSyncDatabase, table: string, ou = '1 = 1') =>
  (await db.get<{ n: number }>(`SELECT count(*) AS n FROM ${table} WHERE ${ou}`)).n
const journee = (db: PowerSyncDatabase, circuit: string, date: string) =>
  creerRoulage(db, { circuit, date, groupeNom: null, rang: null, total: null, machineId: null })

export const essaisPlanEnBase = [
  doit('24.3 — trois champs suffisent, et le total dit d\'abord ce qui lui manque', async () => {
    const db = await vide()
    await poserDate(db, saisie())
    const s = await lireSaison(db, 2027, JOUR)
    egal([s.entrees.length, s.totaux.tout.journees, s.totaux.tout.sansPrix, s.totaux.tout.totalCentimes],
      [1, 1, 1, 0])
    egal(s.entrees[0].groupe, 'etude')
    egal((await lireSaison(db, 2026, JOUR)).entrees.length, 0, 'une autre année')
  }),

  doit('24.4 — « réservé et payé » : deux journées, une dépense, et recommencer ne double rien', async () => {
    const db = await vide()
    const id = await poserDate(db, saisie({
      date: '2027-04-17', jours: 2, etat: 'retenue', prixCentimes: 27000,
      prixJusquau: '2027-02-26', prixEnsuiteCentimes: 32000,
    }))
    const un = await reserver(db, id, { prixCentimes: 27000, paye: true }, JOUR)
    egal(un?.creees, 2)
    const deux = await reserver(db, id, { prixCentimes: 27000, paye: true }, JOUR)
    egal(deux?.creees, 0)
    egal(deux?.journees, un?.journees, 'les mêmes journées')
    egal([await compter(db, 'roulage'), await compter(db, 'depense')], [2, 1])
    const d = await db.get<{ montant_centimes: number; date_jour: string; poste: string }>(
      `SELECT montant_centimes, date_jour, poste FROM depense`)
    egal([d.montant_centimes, d.date_jour, d.poste], [27000, JOUR, 'engagement'],
      'la dépense porte le jour du paiement')

    // Le tarif est figé : passé le 26 février, il ne bouge plus.
    const s = await lireSaison(db, 2027, '2027-03-01')
    egal([s.entrees.length, s.totaux.tout.inscriptionsCentimes, s.totaux.acquise.journees], [1, 27000, 2])
  }),

  doit('24.4 — une journée déjà au carnet n\'est pas doublée, une réservation non payée n\'invente pas de dépense', async () => {
    const db = await vide()
    const deja = await journee(db, 'Nogaro', '2027-04-10')
    const id = await poserDate(db, saisie({ prixCentimes: 13000 }))
    const r = await reserver(db, id, { prixCentimes: 13000, paye: false }, JOUR)
    egal(r, { journees: [deja], creees: 0 })
    egal([await compter(db, 'roulage'), await compter(db, 'depense')], [1, 0])
    egal((await lireDate(db, id))?.etat, 'reservee')
    egal((await lireSaison(db, 2027, JOUR)).totaux.tout.inscriptionsCentimes, 13000)
    egal(await reserver(db, 'inconnue', { prixCentimes: null, paye: false }, JOUR), null)
  }),

  doit('24.4 — une journée déplacée au carnet emmène sa date, et ne se compte qu\'une fois', async () => {
    const db = await vide()
    const id = await poserDate(db, saisie({ prixCentimes: 13000 }))
    const { journees } = (await reserver(db, id, { prixCentimes: 13000, paye: true }, JOUR))!
    await modifierRoulage(db, journees[0], {
      circuit: 'Nogaro', date: '2027-04-24', groupeNom: null, rang: null, total: null, machineId: null,
    })
    await suivreLaJournee(db, { date: '2027-04-10', circuit: 'Nogaro' }, { date: '2027-04-24', circuit: 'Nogaro' })
    const s = await lireSaison(db, 2027, JOUR)
    egal(s.entrees.map((e) => [e.date, e.inscriptionCentimes]), [['2027-04-24', 13000]])

    // Une date d'un autre circuit, encore à l'étude le même jour, ne bouge pas.
    const autre = await poserDate(db, saisie({ date: '2027-05-08', circuit: 'Lédenon' }))
    await suivreLaJournee(db, { date: '2027-05-08', circuit: 'Albi' }, { date: '2027-05-15', circuit: 'Albi' })
    egal((await lireDate(db, autre))?.date, '2027-05-08')
  }),

  doit('24.4 — réserver un circuit ne touche pas la journée d\'un autre, le même jour', async () => {
    const db = await vide()
    const nogaro = await journee(db, 'Nogaro', '2027-04-10')
    await creerDepense(db, {
      cible: 'roulage', roulageId: nogaro, machineId: null, centimes: 13000, libelle: '', date: JOUR,
      poste: 'engagement',
    })
    const id = await poserDate(db, saisie({ circuit: 'Pau-Arnos', prixCentimes: 15000 }))
    egal((await reserver(db, id, { prixCentimes: 15000, paye: true }, JOUR))?.creees, 1)
    const s = await lireSaison(db, 2027, JOUR)
    egal(s.entrees.map((e) => `${e.circuit} ${e.inscriptionCentimes}`).sort(), ['Nogaro 13000', 'Pau-Arnos 15000'])
  }),

  doit('24.1 — une journée saisie sans prix n\'emprunte pas celui d\'un projet ailleurs', async () => {
    const db = await vide()
    await journee(db, 'Nogaro', '2027-04-10')
    await poserDate(db, saisie({ circuit: 'Pau-Arnos', prixCentimes: 15000 }))
    const s = await lireSaison(db, 2027, JOUR)
    egal(s.entrees.map((e) => `${e.circuit} ${e.inscriptionCentimes} ${e.groupe}`).sort(),
      ['Nogaro null acquise', 'Pau-Arnos 15000 etude'])
  }),

  doit('24.4 — un week-end corrigé un jour à la fois garde son prix et ses deux journées', async () => {
    // Quel que soit le jour corrigé en premier, et que l'inscription soit payée ou non.
    for (const paye of [true, false]) for (const ordre of [[0, 1], [1, 0]]) {
      const db = await vide()
      const id = await poserDate(db, saisie({ date: '2027-04-17', jours: 2, prixCentimes: 27000 }))
      const { journees } = (await reserver(db, id, { prixCentimes: 27000, paye }, JOUR))!
      for (const i of ordre) {
        const avant = ['2027-04-17', '2027-04-18'][i], apres = ['2027-04-24', '2027-04-25'][i]
        await db.writeTransaction(async (tx) => {
          await modifierRoulage(tx, journees[i], {
            circuit: 'Nogaro', date: apres, groupeNom: null, rang: null, total: null, machineId: null,
          })
          await suivreLaJournee(tx, { date: avant, circuit: 'Nogaro' }, { date: apres, circuit: 'Nogaro' })
        })
        const { totaux } = await lireSaison(db, 2027, JOUR)
        egal([totaux.tout.totalCentimes, totaux.tout.journees], [27000, 2],
          `payé ${paye}, jour ${i} déplacé (ordre ${ordre})`)
      }
    }
  }),

  doit('24.4 — deux dates le même jour au même circuit : c\'est la réservée qui suit', async () => {
    const db = await vide()
    await poserDate(db, saisie({ date: '2027-04-17', prixCentimes: 14500 }))
    const prise = await poserDate(db, saisie({ date: '2027-04-17', prixCentimes: 13000 }))
    const { journees } = (await reserver(db, prise, { prixCentimes: 13000, paye: true }, JOUR))!
    await modifierRoulage(db, journees[0], {
      circuit: 'Nogaro', date: '2027-04-24', groupeNom: null, rang: null, total: null, machineId: null,
    })
    await suivreLaJournee(db, { date: '2027-04-17', circuit: 'Nogaro' }, { date: '2027-04-24', circuit: 'Nogaro' })
    egal((await lireDate(db, prise))?.date, '2027-04-24')
    egal((await lireSaison(db, 2027, JOUR)).totaux.tout.totalCentimes, 27500)
  }),

  doit('24.4 — coupées au milieu, une réservation et une reprise n\'écrivent rien', async () => {
    /** La même base, dont l'écriture lâche à la `n`-ième journée posée. */
    const quiLache = (db: PowerSyncDatabase, n: number): PowerSyncDatabase => {
      const lie = <T extends object>(o: T, k: string | symbol) => {
        const v = Reflect.get(o, k, o)
        return typeof v === 'function' ? v.bind(o) : v
      }
      return new Proxy(db, {
        get: (o, k) => k !== 'writeTransaction' ? lie(o, k)
          : (faire: (tx: object) => Promise<unknown>) => o.writeTransaction((tx) => faire(new Proxy(tx, {
            get: (t, q) => q !== 'execute' ? lie(t, q) : (sql: string, v?: unknown[]) => {
              if (/INSERT INTO roulage/.test(sql) && --n < 0) throw new Error('coupé')
              return t.execute(sql, v)
            },
          }))),
      })
    }
    const lache = async (f: () => Promise<unknown>) => { try { await f(); return false } catch { return true } }
    const db = await vide()
    const id = await poserDate(db, saisie({ date: '2027-04-17', jours: 2, etat: 'retenue', prixCentimes: 27000 }))
    vrai(await lache(() => reserver(quiLache(db, 1), id, { prixCentimes: 27000, paye: true }, JOUR)), 'elle échoue')
    egal([await compter(db, 'roulage'), await compter(db, 'depense'), (await lireDate(db, id))?.etat], [0, 0, 'retenue'])

    const fichier = [saisie({ etat: 'reservee', prixCentimes: 13000 }),
      saisie({ date: '2027-05-08', etat: 'reservee', prixCentimes: 13000 }), saisie({ date: '2027-06-05', prixCentimes: 14000 })]
    vrai(await lache(() => garderDates(quiLache(db, 1), fichier, 'fichier', JOUR)), 'elle échoue')
    egal([await compter(db, TABLE), await compter(db, 'roulage')], [1, 0], 'le second essai ne doublera rien')
    await garderDates(db, fichier, 'fichier', JOUR)
    egal([await compter(db, TABLE), await compter(db, 'roulage')], [4, 2])
  }),

  doit('24.4 — le jour même, l\'accueil montre la journée, pas la date du plan', async () => {
    const db = await vide()
    const id = await poserDate(db, saisie({ prixCentimes: 13000 }))
    egal((await prochaineAuPlan(db, '2027-04-10'))?.id, id)
    await reserver(db, id, { prixCentimes: 13000, paye: true }, JOUR)
    egal(await prochaineAuPlan(db, '2027-04-10'), null)
  }),

  doit('24.1 — retirer une date du plan laisse le carnet entier', async () => {
    const db = await vide()
    const id = await poserDate(db, saisie({ prixCentimes: 13000 }))
    await reserver(db, id, { prixCentimes: 13000, paye: true }, JOUR)
    await retirerDate(db, id)
    egal([await compter(db, TABLE), await compter(db, 'roulage'), await compter(db, 'depense')], [0, 1, 1])
  }),

  doit('24.1 — une moitié de prix ne se garde pas', async () => {
    const db = await vide()
    const id = await poserDate(db, saisie({ prixJusquau: '2027-02-26', prixEnsuiteCentimes: 16000 }))
    egal((await lireDate(db, id))?.prixJusquau, null, 'une fin de tarif sans tarif')
    await changerDate(db, id, saisie({ prixCentimes: 13000, prixEnsuiteCentimes: 16000 }))
    egal((await lireDate(db, id))?.prixEnsuiteCentimes, null, 'une suite sans date de fin')
  }),

  doit('24.3 — ce qui vient à côté se reporte de la dernière journée vécue là, et la nomme', async () => {
    const db = await vide()
    const depenser = (roulageId: string, centimes: number, poste: 'engagement' | 'essence') =>
      creerDepense(db, { cible: 'roulage', roulageId, machineId: null, centimes, libelle: '', date: JOUR, poste })
    await depenser(await journee(db, 'Pau-Arnos', '2026-06-01'), 5000, 'essence')
    const juillet = await journee(db, 'pau arnos', '2026-07-01')
    await depenser(juillet, 13000, 'engagement'); await depenser(juillet, 8400, 'essence')
    await depenser(await journee(db, 'Pau-Arnos', '2026-08-01'), 13000, 'engagement')
    await depenser(await journee(db, 'Pau-Arnos', '2027-08-01'), 9900, 'essence')
    egal(await dernierACote(db, 'Pau-Arnos', JOUR), { date: '2026-07-01', centimes: 8400 },
      'ni l\'inscription, ni une journée à venir')
    egal(await dernierACote(db, 'Nogaro', JOUR), null)
  }),

  doit('26.4 — la saison affichée est celle de la prochaine date, sans regarder le mois', async () => {
    const db = await vide()
    egal(await anneeAffichee(db, '2026-07-14'), 2026, 'rien de prévu, en pleine saison')
    egal(await anneeAffichee(db, '2026-12-25'), 2027, 'rien de prévu : une place prise aujourd\'hui tomberait l\'an prochain')
    await journee(db, 'Nogaro', '2026-09-01')
    await poserDate(db, saisie())
    egal(await anneeAffichee(db, '2026-12-25'), 2027)
    await journee(db, 'Jerez', '2026-12-28')
    egal(await anneeAffichee(db, '2026-12-25'), 2026, 'il roule encore cette année')
  }),

  doit('26.1 — sans journée au carnet, l\'accueil montre la prochaine date du plan', async () => {
    const db = await vide()
    egal((await sourceAccueil(db, JOUR)).genre, 'vide')
    await poserDate(db, saisie({ circuit: 'Lédenon' }))
    await poserDate(db, saisie({ etat: 'retenue' }))
    egal((await prochaineAuPlan(db, JOUR))?.circuit, 'Nogaro', 'la plus engagée du même jour')
    const s = await sourceAccueil(db, JOUR)
    vrai(s.genre === 'plan' && s.date.circuit === 'Nogaro', `accueil : ${JSON.stringify(s)}`)
    await journee(db, 'Albi', '2027-06-01')
    egal((await sourceAccueil(db, JOUR)).genre, 'a_venir', 'une journée réservée passe devant')
  }),

  doit('25.4 — un fichier de saison ramène ses états, et ce qui est réservé entre au carnet sans dépense', async () => {
    const db = await vide()
    await garderDates(db, [
      saisie({ etat: 'retenue', prixCentimes: 13000 }),
      saisie({ date: '2027-06-05', jours: 2, circuit: 'Lédenon', etat: 'reservee', prixCentimes: 29900 }),
    ], 'fichier', JOUR)
    egal((await lireDates(db, 2027)).map((d) => d.etat), ['retenue', 'reservee'])
    egal([await compter(db, 'roulage'), await compter(db, 'depense')], [2, 0])
    egal((await lireSaison(db, 2027, JOUR)).totaux.tout.inscriptionsCentimes, 42900)
  }),

  doit('Livrée — en décembre, les dates de l\'année suivante ne disparaissent pas', async () => {
    const db = await vide()
    egal(await anneesAVenir(db, '2026-12-20'), [])
    await poserDate(db, saisie({ date: '2026-12-01' }))
    await poserDate(db, saisie({ date: '2026-12-27' }))
    await poserDate(db, saisie({ date: '2027-04-10' }))
    await poserDate(db, saisie({ date: '2027-05-08' }))
    // Au plan ET au carnet, une date n'en fait qu'une.
    await journee(db, 'Nogaro', '2027-04-10')
    egal(await anneesAVenir(db, '2026-12-20'), [{ annee: 2026, dates: 1 }, { annee: 2027, dates: 2 }])
  }),

  doit('Livrée — l\'accueil compte aussi l\'argent qui n\'est à aucune journée', async () => {
    const db = await vide()
    egal(await horsDesJournees(db, 2027), 0)
    const roulage = await journee(db, 'Nogaro', '2027-04-10')
    const machine = await creerMachine(db, { marque: 'Honda', modele: 'CBR 1000 RR', annee: 2010, sprite: null })
    const payer = (centimes: number, date: string, cible: 'roulage' | 'machine') => creerDepense(db, {
      cible, roulageId: cible === 'roulage' ? roulage : null, machineId: cible === 'machine' ? machine : null,
      centimes, libelle: '', date, poste: cible === 'roulage' ? 'engagement' : 'pneus',
    })
    await payer(13000, '2027-04-10', 'roulage')
    await payer(36000, '2027-03-01', 'machine')
    await payer(9900, '2026-11-02', 'machine')
    egal(await horsDesJournees(db, 2027), 36000, 'le train de pneus, sans la journée ni l\'an passé')
  }),

  doit('Livrée — l\'accueil montre la pièce la plus avancée, pas la plus ancienne', async () => {
    const db = await vide()
    egal(await horlogeEnVue(db, JOUR), null, 'aucune horloge')
    const machineId = await creerMachine(db, { marque: 'Honda', modele: 'CBR 1000 RR', annee: 2010, sprite: null })
    for (const date of ['2026-04-18', '2026-06-20', '2026-07-18', '2027-04-10'])
      await creerRoulage(db, { circuit: 'Nogaro', date, groupeNom: null, rang: null, total: null, machineId })
    await poserHorloge(db, { machineId, operation: 'Chaîne' })
    egal((await horlogeEnVue(db, JOUR))?.operation, 'Chaîne', 'sans barème, elle compte quand même')
    await poserHorloge(db, { machineId, operation: 'Plaquettes', intervalle: 30 })
    await poserHorloge(db, { machineId, operation: 'Vidange', intervalle: 5 })
    const vue = await horlogeEnVue(db, JOUR)
    egal([vue?.operation, vue?.avancement.ponderes], ['Vidange', 3], 'une journée à venir n\'use rien')
  }),

  doit('24.2 — le plan s\'emporte, et un effacement l\'emporte aussi', async () => {
    const db = await vide()
    await garderDates(db, [saisie(), saisie({ date: '2027-05-01' })], 'lien', JOUR)
    const fichier = JSON.parse(await (await composer(db, false)).text()) as Record<string, { vient_de: string }[]>
    egal(fichier[TABLE].map((l) => l.vient_de), ['lien', 'lien'])
    await db.disconnectAndClear()
    egal(await compter(db, TABLE), 0, 'dates restantes après effacement')
  }),

  doit('24.2 — porte fermée, une date n\'entre jamais dans la file d\'envoi ; ouverte, elle y entre', async () => {
    const db = await vide()
    await poserDate(db, saisie())
    egal(await compter(db, 'ps_crud'), PLAN_SYNCHRONISE ? 1 : 0)
  }),

  doit('24.2 — à l\'ouverture de la porte, chaque date déménage une fois et une seule', async () => {
    const db = await vide()
    egal(await demenager(db, false), 0)
    if (!PLAN_SYNCHRONISE) return
    await db.execute(
      `INSERT INTO plan_journee_local (id, date_jour, jours, circuit_nom, etat, prix_centimes, note)
       VALUES ('a', '2027-04-10', 1, 'Nogaro', 'retenue', 13000, 'boxes à l''ombre'),
              ('b', '2027-05-08', 2, 'Lédenon', 'etude', NULL, NULL)`)
    egal([await demenager(db), await demenager(db)], [2, 0])
    egal((await lireDates(db, 2027)).map((d) => [d.id, d.jours, d.etat, d.prixCentimes, d.note]),
      [['a', 1, 'retenue', 13000, 'boxes à l\'ombre'], ['b', 2, 'etude', null, null]])
    egal([await compter(db, 'plan_journee_local'), await compter(db, 'ps_crud')], [0, 2])
  }),
]
