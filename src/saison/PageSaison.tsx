import { useEffect, useMemo, useState } from 'react'
import { JOURS_MAX, montantDe, prixAu, type DatePlan } from '../plan/calcul'
import { ecrireAgenda } from '../plan/agenda'
import { CIRCUITS_EMBARQUES } from '../plan/circuits'
import {
  anneeAPreparer, anneeDe, compter, enCentimes, enJournees, enSaisie, estUnJour, formaterEuros,
  jourDuMois, joursDe,
} from '../plan/ecrit'
import {
  aPartager, DIRE_LECTURE, ecrireFragment, lireFragment, type DateRecue, type Lecture, type SaisonRecue,
} from '../plan/lien'
import { estimer, RELEVE_LE, REPERES, SAISON_LOISIR, type Repere } from '../plan/reperes'
import { CONTACT, EDITEUR, PRODUCT_NAME } from '../product'
import { ChoixDates, cleDe, sansDoublon } from './ChoixDates'
import { auDepart, CLE_PAGE, relire, type DateAMoi, type Retenu } from './memoire'
import { envoyerLien, sortirFichier, type Sortie } from './sortir'

/**
 * « CE QUE COÛTE TA SAISON » — épique 25.
 *
 * Un inconnu ouvre la page et lit un chiffre avant d'avoir rien tapé. Chaque
 * ligne se corrige d'un doigt, dit d'où vient sa valeur de départ, et le total
 * annonce ce qu'il ne compte pas avant de se donner.
 *
 * Reçue d'un organisateur, elle montre d'abord ses journées : c'est pour elles
 * qu'on a touché le lien. Le chiffre suit les cases.
 */
const jourLocal = (): string => new Date().toLocaleDateString('fr-CA')

const lireRetenu = (): Retenu => {
  try { return relire(localStorage.getItem(CLE_PAGE)) } catch { return auDepart() }
}

/** « d’Ana », « de Léo ». Le titre est la première chose que lit un organisateur
 *  à qui l’on écrit : son propre nom ne peut pas y être de travers. */
const deQui = (nom: string) => /^[aeiouœæ]/i.test(nom.normalize('NFD')) ? `d’${nom}` : `de ${nom}`

const titreDe = (s: SaisonRecue): string => s.genre === 'organisateur'
  ? `Les journées ${s.annee}${s.nom ? ` ${deQui(s.nom)}` : ''}`
  : s.nom ? `La saison ${s.annee} ${deQui(s.nom)}` : `Une saison ${s.annee}`

/** Une date de la page, au format du plan : le calcul, le lien et l'agenda sont
 *  ceux de l'application. */
const enDate = (d: DateRecue): DatePlan =>
  ({ ...d, id: cleDe(d), etat: 'retenue', aCoteCentimes: null, note: null })

export function PageSaison() {
  const [jour] = useState(jourLocal)
  const [lecture, setLecture] = useState<Lecture | null>(() => lireFragment(location.hash))
  const [retenu, setRetenu] = useState<Retenu>(lireRetenu)
  const recue = lecture?.ok ? lecture.saison : null

  const recues = useMemo<DateRecue[]>(() => sansDoublon((recue?.dates ?? []).map((d) => ({
    ...d, organisateur: d.organisateur ?? (recue!.genre === 'organisateur' ? recue!.nom : null),
  }))), [recue])
  /** Les dates tapées pendant CETTE visite. */
  const [posees, setPosees] = useState<ReadonlySet<string>>(new Set())
  /** ⚠ SES DATES À SOI NE S'AJOUTENT PAS À LA SAISON D'UN AUTRE. La page les garde
   *  d'une visite à l'autre : rouvrir son propre lien les comptait deux fois, et
   *  celui d'un copain les additionnait aux siennes. */
  const miennesParmi = (dates: readonly DateAMoi[], tapees: ReadonlySet<string>) => {
    const deja = new Set(recues.map(cleDe))
    return dates.filter((d) => !deja.has(cleDe(d))
      && (recue?.genre !== 'pilote' || tapees.has(cleDe(d))))
  }

  /** La saison d'un pilote arrive cochée : c'est la sienne. Un calendrier arrive
   *  vide : trente journées cochées d'office annonceraient six mille euros. */
  const cocheesAuDepart = (l: Lecture | null, dates: readonly DateRecue[], miennes: readonly DateAMoi[]) =>
    new Set([
      ...(l?.ok && l.saison.genre === 'pilote' ? dates : []).filter((d) => !passee(d, jour)),
      ...miennes,
    ].map(cleDe))
  const [cochees, setCochees] = useState<ReadonlySet<string>>(
    () => cocheesAuDepart(lecture, recues, miennesParmi(retenu.dates, new Set())))

  useEffect(() => {
    // Un second lien ouvert dans le même onglet ne recharge pas la page : tout
    // repart de lui.
    const suivre = () => location.reload()
    window.addEventListener('hashchange', suivre)
    return () => window.removeEventListener('hashchange', suivre)
  }, [])
  useEffect(() => {
    try { localStorage.setItem(CLE_PAGE, JSON.stringify(retenu)) } catch { /* navigation privée */ }
  }, [retenu])

  const miennes = miennesParmi(retenu.dates, posees)
  const toutes = [...recues, ...miennes].sort((a, b) => a.date.localeCompare(b.date))
  const gardees = toutes.filter((d) => cochees.has(cleDe(d)))
  const annee = recue?.annee ?? (gardees[0] ? anneeDe(gardees[0].date) : anneeAPreparer(jour))
  /** Reçue d'un pilote, la saison est faite : on ne lui ajoute pas de journées. */
  const journees = recue?.genre === 'pilote' ? 0 : retenu.journees
  const e = estimer(retenu.montants, journees,
    gardees.map((d) => ({ jours: d.jours, centimes: montantDe(prixAu(d, jour)) })))
  const joursGardes = gardees.reduce((s, d) => s + d.jours, 0)

  const basculer = (cle: string) => setCochees((c) => {
    const n = new Set(c)
    if (!n.delete(cle)) n.add(cle)
    return n
  })
  const ajouter = (d: DateAMoi) => {
    setRetenu((r) => ({ ...r, dates: [...r.dates.filter((x) => cleDe(x) !== cleDe(d)), d] }))
    setPosees((p) => new Set(p).add(cleDe(d)))
    setCochees((c) => new Set(c).add(cleDe(d)))
  }
  const oter = (cle: string) =>
    setRetenu((r) => ({ ...r, dates: r.dates.filter((x) => cleDe(x) !== cle) }))

  const chiffre = (
    <section className="bloc total" aria-labelledby="total-titre">
      <h2 id="total-titre" className="libelle">
        {recue ? 'Ce qu’elle coûte' : `Ta saison ${annee}`}
      </h2>
      {e.nonComptes.length > 0 && (
        <p className="note">Sans compter : {e.nonComptes.join(', ')}.</p>
      )}
      <p className="somme-totale" role="status">
        <span className="chiffre">{formaterEuros(e.totalCentimes)}</span>
        <span className="note"> pour {enJournees(e.journees)}</span>
      </p>
      {recue?.genre !== 'pilote' && (
        <Compteur nom="Journées" valeur={String(e.journees)}
                  moins={e.journees > Math.max(1, joursGardes)
                    ? () => setRetenu((r) => ({ ...r, journees: e.journees - 1 })) : null}
                  plus={e.journees < 60
                    ? () => setRetenu((r) => ({ ...r, journees: e.journees + 1 })) : null}
                  direMoins="Une journée de moins" direPlus="Une journée de plus" />
      )}
      <p className="note">
        {e.chiffrees > 0 && e.chiffrees < e.journees
          ? `${enJournees(e.chiffrees)} au vrai tarif, les autres au repère. ` : ''}
        Un ordre de grandeur : corrige chaque ligne, le total suit. Pour comparer, une saison loisir de
        cinq à six journées est donnée à {insecable(SAISON_LOISIR.texte)} (<Source de={SAISON_LOISIR.source} />).
      </p>
    </section>
  )

  const lignes = (
    <section className="lignes" aria-labelledby="lignes-titre">
      <h2 id="lignes-titre">D’où vient ce chiffre</h2>
      {REPERES.map((r) => (
        <Ligne key={r.cle} r={r} centimes={retenu.montants[r.cle]} total={e.parPoste[r.cle]}
               journees={e.journees}
               sur={(c) => setRetenu((x) => ({ ...x, montants: { ...x.montants, [r.cle]: c } }))} />
      ))}
    </section>
  )

  const dates = (
    <section className="dates" aria-labelledby="dates-titre">
      <h2 id="dates-titre">{recue ? (recue.genre === 'organisateur' ? 'Coche les tiennes' : 'Les dates') : 'Tes dates'}</h2>
      {toutes.length > 0 && (
        <ChoixDates dates={toutes} cochees={cochees} jour={jour} annee={annee} onBasculer={basculer}
                    onOter={(d) => miennes.some((x) => cleDe(x) === cleDe(d)) ? () => oter(cleDe(d)) : null} />
      )}
      {!toutes.length && (
        <p className="note">Pose celles que tu connais : leur vrai tarif remplace le repère.</p>
      )}
      <AjouterDate onAjouter={ajouter} replie={toutes.length > 0} />
    </section>
  )

  return (
    <main className="page">
      <header>
        <h1>{recue ? titreDe(recue) : 'Ce que coûte ta saison sur circuit'}</h1>
        {recue?.genre === 'organisateur' && (
          <p className="note">
            {recue.releveLe && `Prix relevés le ${jourDuMois(recue.releveLe, anneeDe(jour))}. `}
            L’organisateur fait foi.
            {recue.site && <> <a href={recue.site} target="_blank" rel="noopener noreferrer">Voir son site</a></>}
          </p>
        )}
        {!recue && (
          <p className="texte">Un chiffre tout de suite, puis tes vraies dates. Sans compte, sans rien installer.</p>
        )}
        {lecture && !lecture.ok && <p className="erreur" role="alert">{DIRE_LECTURE[lecture.raison]}</p>}
      </header>

      {recue ? <>{dates}{chiffre}{lignes}</> : <>{chiffre}{lignes}{dates}</>}

      <Sortir gardees={gardees} annee={annee} jour={jour} />

      <footer>
        <p className="note">
          Rien de ce que tu écris ici ne quitte ton téléphone. Un lien envoyé porte ses dates dans
          l’adresse, après le signe #, que les navigateurs n’envoient à aucun serveur.
        </p>
        <p className="note">
          Fourchettes relevées le {jourDuMois(RELEVE_LE, anneeDe(jour))} sur les sites cités. Elles se
          contredisent, et ce sont des valeurs de départ, pas des tarifs.
        </p>
        <p className="note">
          Une page de {PRODUCT_NAME}, carnet de roulage moto. {EDITEUR && `Éditeur : ${EDITEUR}. `}
          {CONTACT && <a href={`mailto:${CONTACT}`}>{CONTACT}</a>}
        </p>
        {(recue || retenu.dates.length > 0 || lecture) && (
          <button type="button" className="lien" onClick={() => {
            setRetenu(auDepart()); setLecture(null); setCochees(new Set())
            history.replaceState(null, '', location.pathname)
          }}>Repartir de zéro</button>
        )}
      </footer>
    </main>
  )
}

const passee = (d: DateRecue, jour: string): boolean => joursDe(d.date, d.jours).every((j) => j < jour)

/** « 2 500 à 6 000 € » ne se coupe pas en bout de ligne. */
const insecable = (s: string): string => s.replaceAll(' ', '\u00a0')

function Source({ de }: { de: { nom: string; url: string } }) {
  return <a href={de.url} target="_blank" rel="noopener noreferrer">{de.nom}</a>
}

function Compteur({ nom, valeur, moins, plus, direMoins, direPlus, children }: {
  nom: string; valeur?: string
  /** `null` : le bout est atteint, le bouton le dit en se désactivant. */
  moins: (() => void) | null; plus: (() => void) | null
  direMoins: string; direPlus: string; children?: React.ReactNode
}) {
  return (
    <div className="compteur" role="group" aria-label={nom}>
      <button type="button" aria-label={direMoins} disabled={!moins} onClick={() => moins?.()}>−</button>
      {children ?? <span className="chiffre">{valeur}</span>}
      <button type="button" aria-label={direPlus} disabled={!plus} onClick={() => plus?.()}>+</button>
    </div>
  )
}

/** Un poste : son montant, son unité, sa fourchette et ses sources. */
function Ligne({ r, centimes, total, journees, sur }: {
  r: Repere; centimes: number; total: number; journees: number; sur: (centimes: number) => void
}) {
  /** Ce que la personne tape, tant qu'elle tape. « 13 » avant « 135 » ne doit pas
   *  être réécrit sous ses doigts. */
  const [saisie, setSaisie] = useState<string | null>(null)
  return (
    <div className="ligne" data-poste={r.cle}>
      <div className="ligne-tete">
        <h3>{r.nom} <span className="note">{r.par === 'journée' ? 'par journée' : 'pour la saison'}</span></h3>
        <Compteur nom={r.nom}
                  direMoins={`${r.nom} : ${formaterEuros(r.pasCentimes)} de moins`}
                  direPlus={`${r.nom} : ${formaterEuros(r.pasCentimes)} de plus`}
                  moins={centimes > 0 ? () => { setSaisie(null); sur(Math.max(0, centimes - r.pasCentimes)) } : null}
                  plus={() => { setSaisie(null); sur(centimes + r.pasCentimes) }}>
          <label className="montant">
            <span className="cache">{r.nom}, en euros</span>
            <input inputMode="decimal" autoComplete="off" value={saisie ?? enSaisie(centimes)}
                   onChange={(e) => {
                     setSaisie(e.target.value)
                     const c = enCentimes(e.target.value || '0')
                     if (c != null) sur(c)
                   }}
                   onBlur={() => setSaisie(null)} />
            <span aria-hidden="true">€</span>
          </label>
        </Compteur>
      </div>
      <p className="note">
        {r.precision && `${r.precision} `}
        {r.fourchettes.map((f, i) => (
          <span key={f.source.nom}>{i > 0 && ' · '}{insecable(f.texte)} (<Source de={f.source} />)</span>
        ))}
        {r.par === 'journée' && total > 0 && journees > 1 && (
          <span>. Soit {formaterEuros(total)} en tout</span>
        )}
      </p>
    </div>
  )
}

function AjouterDate({ onAjouter, replie }: { onAjouter: (d: DateAMoi) => void; replie: boolean }) {
  const [ouvert, setOuvert] = useState(false)
  const [circuit, setCircuit] = useState('')
  const [date, setDate] = useState('')
  const [jours, setJours] = useState(1)
  const [prix, setPrix] = useState('')
  const illisible = prix.trim() !== '' && enCentimes(prix) == null
  const pret = circuit.trim() !== '' && estUnJour(date) && !illisible
  if (replie && !ouvert)
    return <button type="button" className="bouton second" onClick={() => setOuvert(true)}>Ajouter une date</button>
  return (
    <form className="bloc ajout" onSubmit={(e) => {
      e.preventDefault()
      if (!pret) return
      onAjouter({
        aMoi: true, circuit: circuit.trim(), date, jours, prixCentimes: enCentimes(prix),
        organisateur: null, prixJusquau: null, prixEnsuiteCentimes: null, lien: null,
      })
      setCircuit(''); setDate(''); setJours(1); setPrix(''); setOuvert(false)
    }}>
      <label>Circuit
        <input className="champ" list="circuits" value={circuit} maxLength={60} autoComplete="off"
               onChange={(e) => setCircuit(e.target.value)} />
      </label>
      <datalist id="circuits">
        {CIRCUITS_EMBARQUES.map((c) => <option key={c.nom} value={c.nom} />)}
      </datalist>
      <div className="deux">
        <label>Premier jour
          <input className="champ" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>Jours
          <select className="champ" aria-label="Nombre de jours" value={jours} onChange={(e) => setJours(Number(e.target.value))}>
            {Array.from({ length: JOURS_MAX }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      </div>
      <label>Prix, si tu le connais{jours > 1 && ', tous jours compris'}
        <input className="champ" inputMode="decimal" value={prix} autoComplete="off" placeholder="135"
               onChange={(e) => setPrix(e.target.value)} />
      </label>
      {illisible && <p className="erreur" role="alert">Un montant s’écrit 135 ou 135,50.</p>}
      <button className="bouton second" disabled={!pret}>Ajouter cette date</button>
    </form>
  )
}

/** Ce qu'on emporte d'ici. Rien ne s'affiche tant qu'il n'y a rien à emporter. */
function Sortir({ gardees, annee, jour }: { gardees: DateRecue[]; annee: number; jour: string }) {
  const [nom, setNom] = useState('')
  const [sortie, setSortie] = useState<Sortie | null>(null)
  const [avecTarifs, setAvecTarifs] = useState(false)
  const dates = gardees.filter((d) => !passee(d, jour)).map(enDate)
  if (!dates.length)
    return (
      <p className="note">
        Coche ou ajoute une date pour l’envoyer, la mettre dans ton agenda ou la garder.
      </p>
    )
  const tarifs = dates.filter((d) => prixAu(d, jour).genre === 'avant').length
  const url = `${location.origin}/saison#${ecrireFragment(aPartager(dates, nom, annee))}`
  return (
    <section className="sortir" aria-labelledby="sortir-titre">
      <h2 id="sortir-titre">{compter(dates.length, 'date', 'dates')} à emporter</h2>
      <a className="bouton" href={`/#${ecrireFragment(aPartager(dates, null, annee))}`}>Garder dans mon carnet</a>
      <p className="note">
        Le carnet suit la dépense réelle, la préparation et la moto. Il marche sans compte et sans
        réseau. S’il est déjà sur ton écran d’accueil, envoie-toi le lien et ouvre-le dans « Reprendre
        une saison ».
      </p>
      <label>Ton prénom, si tu envoies le lien (facultatif)
        <input className="champ" value={nom} maxLength={40} autoComplete="given-name"
               onChange={(e) => { setNom(e.target.value); setSortie(null) }} />
      </label>
      <div className="deux">
        <button type="button" className="bouton second" onClick={() =>
          void envoyerLien(url, `Une saison moto ${annee}`).then(setSortie)}>Envoyer</button>
        <button type="button" className="bouton second" onClick={() =>
          void sortirFichier(ecrireAgenda(dates, jour, avecTarifs), `saison-${annee}.ics`, 'text/calendar')}>
          Dans mon agenda
        </button>
      </div>
      {tarifs > 0 && (
        <button type="button" className="coche" role="checkbox" aria-checked={avecTarifs}
                data-actif={avecTarifs ? '1' : '0'} onClick={() => setAvecTarifs(!avecTarifs)}>
          Dans l’agenda, ajouter aussi le dernier jour de {tarifs > 1 ? `ces ${tarifs} tarifs` : 'ce tarif'}
        </button>
      )}
      {sortie === 'copie' && <p className="note" role="status">Lien copié.</p>}
      {sortie === 'refus' && (
        <label>Ce navigateur refuse la copie. Voici le lien :
          <textarea className="champ" readOnly rows={3} value={url} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </section>
  )
}
