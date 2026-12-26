import { useCallback, useEffect, useState } from 'react'
import type { PowerSyncDatabase } from '@powersync/web'
import { evenements, viserEvenement, type Evenement } from '../db/atelier'
import { enCentimes, formaterEuros } from '../db/depot'
import { aujourdhui } from '../db/vecu'
import { anneeDe, jourDuMois } from '../plan/ecrit'

/**
 * LES ÉVÉNEMENTS VISÉS — FR-54, « un objet léger ».
 *
 * Sa pauvreté est le sujet, pas un manque : une date APPROXIMATIVE et un coût
 * ESTIMÉ. Exiger un jour précis transformerait un désir en engagement, et le
 * pilote cesserait d'en poser. Rien ici ne relance, rien ne décompte.
 */
export function Evenements({ db, onEcrit }: { db: PowerSyncDatabase; onEcrit: () => void }) {
  const [liste, setListe] = useState<Evenement[]>([])
  const [saisie, setSaisie] = useState(false)
  const [libelle, setLibelle] = useState('')
  const [date, setDate] = useState('')
  const [cout, setCout] = useState('')

  const charger = useCallback(async () => setListe(await evenements(db)), [db])
  useEffect(() => { void charger() }, [charger])

  const poser = async () => {
    await viserEvenement(db, {
      libelle, date: date || null, centimes: cout.trim() ? enCentimes(cout) : null,
    })
    setLibelle(''); setDate(''); setCout(''); setSaisie(false)
    await charger(); onEcrit()
  }

  return (
    <section className="pile" aria-labelledby={liste.length ? 'vises' : undefined}>
      {liste.length > 0 && <h2 id="vises" className="titre-section">Ce que tu vises</h2>}
      {liste.map((e) => (
        <div key={e.id} className="bloc rang">
          <span className="texte">{e.libelle}</span>
          <span className="libelle faible">
            {e.date_approx ? `vers le ${jourDuMois(e.date_approx, anneeDe(aujourdhui()))}` : 'sans date'}
            {e.cout_estime_centimes != null ? ` · ~${formaterEuros(e.cout_estime_centimes)}` : ''}
          </span>
        </div>
      ))}
      {saisie ? (
        <div className="bloc pile">
          <div className="libelle">Ce que tu vises</div>
          <input className="champ" value={libelle} onChange={(e) => setLibelle(e.target.value)}
                 placeholder="Bol d'Or" autoComplete="off" />
          <div className="libelle">Quand, à peu près</div>
          <input className="champ" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <div className="libelle">Ce que ça coûterait, à vue de nez</div>
          <input className="champ" value={cout} onChange={(e) => setCout(e.target.value)}
                 placeholder="600" inputMode="decimal" />
          <button className="bouton" disabled={!libelle.trim()} onClick={() => void poser()}>
            Le viser
          </button>
          <button className="lien" onClick={() => setSaisie(false)}>Annuler</button>
        </div>
      ) : (
        <button className="lien" onClick={() => setSaisie(true)}>Viser un événement</button>
      )}
    </section>
  )
}
