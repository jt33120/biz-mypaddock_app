import { useEffect, useMemo, useState } from 'react'
import type { PowerSyncDatabase } from '@powersync/web'
import { dejaConnue, montantDe, NOM_ETAT, prixAu, type Etat } from '../plan/calcul'
import { lireAgenda } from '../plan/agenda'
import { anneeDe, capitale, dansLaPhrase, enJournees, jourDuMois, joursDe } from '../plan/ecrit'
import {
  DIRE_LECTURE, lireFichier, lireFragment, type DateDuFichier, type Lecture, type SaisonRecue,
} from '../plan/lien'
import { ChoixDates, cleDe, sansDoublon, type DateACocher } from '../saison/ChoixDates'
import { garderDates, lireSaison } from '../db/plan'
import { aujourdhui } from '../db/vecu'
import { Entete } from './Entete'
import { useGeste } from './geste'
import '../styles/plan.css'

/**
 * REPRENDRE UNE SAISON — récit 25.4.
 *
 * D'un lien reçu, d'un fichier de saison ou d'un agenda. Les trois finissent dans
 * la même liste, et RIEN NE S'ÉCRIT AVANT LE BOUTON : ce qui arrive d'ailleurs est
 * une proposition. Les dates déjà connues sont signalées et décochées — reprendre
 * deux fois le même lien ne double pas une saison.
 */
type Matiere = {
  vientDe: 'lien' | 'fichier' | 'agenda'
  titre: string
  precision: string | null
  dates: (DateACocher & Partial<Pick<DateDuFichier, 'etat' | 'aCoteCentimes' | 'note'>> & { propose: boolean })[]
}

const titreDe = (s: SaisonRecue): string => s.genre === 'organisateur'
  ? `Les journées ${s.annee}${s.nom ? ` de ${s.nom}` : ''}`
  : s.nom ? `La saison ${s.annee} de ${s.nom}` : `Une saison ${s.annee}`

const depuisLien = (s: SaisonRecue): Matiere => ({
  vientDe: 'lien', titre: titreDe(s),
  precision: s.releveLe ? `Prix relevés le ${jourDuMois(s.releveLe, s.annee)}. L’organisateur fait foi.` : null,
  dates: s.dates.map((d) => ({
    ...d, organisateur: d.organisateur ?? (s.genre === 'organisateur' ? s.nom : null), propose: true,
  })),
})

export function Reprise({ db, recue, onFini, onAnnuler }: {
  db: PowerSyncDatabase
  /** Ce que portait l'adresse à l'ouverture, ou `null` si l'on vient du plan. */
  recue: Lecture | null
  onFini: (annee: number) => void
  onAnnuler: () => void
}) {
  const jour = aujourdhui()
  const [matiere, setMatiere] = useState<Matiere | null>(
    () => recue?.ok ? depuisLien(recue.saison) : null)
  const [erreur, setErreur] = useState<string | null>(
    () => recue && !recue.ok ? DIRE_LECTURE[recue.raison] : null)
  const [adresse, setAdresse] = useState('')

  const ouvrirLien = () => {
    const i = adresse.indexOf('#')
    const l = lireFragment((i < 0 ? adresse : adresse.slice(i)).trim())
    if (l?.ok) { setErreur(null); setMatiere(depuisLien(l.saison)) }
    else setErreur(l ? DIRE_LECTURE[l.raison] : 'Ce lien ne porte pas de saison.')
  }

  const ouvrirFichier = async (f: File | undefined) => {
    if (!f) return
    const contenu = await f.text()
    const saison = lireFichier(contenu)
    if (saison) {
      setErreur(null)
      return setMatiere({
        vientDe: 'fichier', titre: `Ta saison ${saison.annee}`, precision: null,
        dates: saison.dates.map((d) => ({ ...d, propose: true })),
      })
    }
    const agenda = lireAgenda(contenu, jour)
    if (!agenda) return setErreur('Ce fichier n’est ni une saison, ni un agenda.')
    if (!agenda.length) return setErreur('Cet agenda ne contient aucune date à venir.')
    setErreur(null)
    setMatiere({
      vientDe: 'agenda', titre: 'Dans ton agenda',
      precision: 'Les circuits reconnus sont cochés. Le reste est là si tu en as besoin.',
      dates: agenda.map(({ reconnue, ...d }) => ({ ...d, propose: reconnue })),
    })
  }

  if (matiere) return <ACocher key={matiere.titre} db={db} matiere={matiere} jour={jour}
                               onFini={onFini} onAnnuler={onAnnuler} />
  return (
    <section className="plan-fiche">
      <Entete titre="Reprendre une saison" retour="Ma saison" onRetour={onAnnuler} />
      <p className="texte">
        Le lien d’un copain ou d’un organisateur, un fichier de saison, l’export de ton agenda. Tu
        choisis ensuite ce que tu gardes.
      </p>
      <form className="pile" onSubmit={(e) => { e.preventDefault(); ouvrirLien() }}>
        <label className="libelle" htmlFor="reprise-lien">Un lien</label>
        <input id="reprise-lien" className="champ" value={adresse} autoComplete="off" inputMode="url"
               onChange={(e) => setAdresse(e.target.value)} placeholder="https://…/saison#s=" />
        <button className="bouton secondaire" disabled={!adresse.trim()}>Ouvrir ce lien</button>
      </form>
      <div className="pile">
        <label className="libelle" htmlFor="reprise-fichier">Un fichier de saison ou un agenda (.ics)</label>
        <input id="reprise-fichier" className="champ" type="file"
               accept=".json,.ics,application/json,text/calendar"
               onChange={(e) => { void ouvrirFichier(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      {erreur && <p className="mot-erreur" role="alert">{erreur}</p>}
      <button className="bouton secondaire" onClick={onAnnuler}>Annuler</button>
    </section>
  )
}

function ACocher({ db, matiere, jour, onFini, onAnnuler }: {
  db: PowerSyncDatabase; matiere: Matiere; jour: string
  onFini: (annee: number) => void; onAnnuler: () => void
}) {
  /** `null` tant qu'on ne sait pas ce qui est déjà là : afficher toutes les cases
   *  cochées puis en décocher la moitié ferait taper sur la mauvaise. */
  const [dates, setDates] = useState<Matiere['dates'] | null>(null)
  const [cochees, setCochees] = useState<ReadonlySet<string>>(new Set())
  const [etat, setEtat] = useState<Etat>('etude')

  useEffect(() => {
    let vivant = true
    void (async () => {
      const annees = [...new Set(matiere.dates.map((d) => anneeDe(d.date)))]
      const siennes = (await Promise.all(annees.map((a) => lireSaison(db, a, jour)))).flatMap((s) => s.entrees)
      if (!vivant) return
      const l = sansDoublon(matiere.dates).map((d) => ({ ...d, connue: dejaConnue(d, siennes) }))
      setDates(l)
      setCochees(new Set(l.filter((d) => d.propose && !d.connue
        && joursDe(d.date, d.jours).some((j) => j >= jour)).map(cleDe)))
    })()
    return () => { vivant = false }
  }, [db, matiere, jour])

  const gardees = useMemo(() => (dates ?? []).filter((d) => cochees.has(cleDe(d))), [dates, cochees])
  const total = gardees.reduce((s, d) => s + (montantDe(prixAu(d, jour)) ?? 0), 0)
  const journees = gardees.reduce((s, d) => s + d.jours, 0)

  const [garder, occupe, , erreur] = useGeste(async () => {
    await garderDates(db, gardees.map((d) => ({
      date: d.date, jours: d.jours, circuit: d.circuit, organisateur: d.organisateur,
      etat: d.etat ?? etat, prixCentimes: d.prixCentimes, prixJusquau: d.prixJusquau,
      prixEnsuiteCentimes: d.prixEnsuiteCentimes, aCoteCentimes: d.aCoteCentimes ?? null,
      lien: d.lien, note: d.note ?? null,
    })), matiere.vientDe, jour)
    onFini(anneeDe(gardees[0].date))
  }, 'Ces dates n’ont pas été gardées. Rien n’est entré dans ta saison : réessaie.')

  if (!dates) return null
  const annee = anneeDe(dates[0].date)
  return (
    <section className="plan-fiche" data-reprise={matiere.vientDe}>
      <Entete titre={matiere.titre} retour="Ma saison" onRetour={onAnnuler} />
      {matiere.precision && <p className="note">{matiere.precision}</p>}
      <ChoixDates dates={dates} cochees={cochees} jour={jour} annee={annee}
                  onBasculer={(cle) => setCochees((c) => {
                    const n = new Set(c)
                    if (!n.delete(cle)) n.add(cle)
                    return n
                  })} />
      {matiere.vientDe !== 'fichier' && (
        <div className="pile">
          <div className="libelle">Elles entrent dans ta saison</div>
          <div className="puces">
            {(['etude', 'retenue'] as const).map((x) => (
              <button key={x} type="button" className="puce" data-actif={etat === x ? '1' : '0'}
                      aria-pressed={etat === x} onClick={() => setEtat(x)}>{capitale(NOM_ETAT[x])}</button>
            ))}
          </div>
        </div>
      )}
      <p className="texte" role="status">
        {gardees.length
          ? `${enJournees(journees)} cochée${journees > 1 ? 's' : ''}, ${dansLaPhrase(total)} d’inscriptions.`
          : 'Aucune date cochée.'}
      </p>
      {erreur && <p className="mot-erreur" role="alert">{erreur}</p>}
      <button className="bouton" disabled={!gardees.length || occupe} onClick={() => void garder()}>
        {occupe ? 'Enregistrement…' : gardees.length > 1 ? `Garder ${gardees.length} dates` : 'Garder cette date'}
      </button>
      <button className="bouton secondaire" onClick={onAnnuler}>Ne rien garder</button>
    </section>
  )
}
