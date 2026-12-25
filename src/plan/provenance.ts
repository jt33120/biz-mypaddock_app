/**
 * D'OÙ VIENT QUELQU'UN — deux mots, retenus une fois (AD-26, FR-83).
 *
 * `/saison?de=nom-court&quoi=calendrier` : la première visite retient `de` et
 * `quoi` sur l'appareil. Ils n'en partent que si la personne crée un compte, et
 * ils partent alors avec elle. Aucun autre envoi, aucun identifiant, aucun tiers.
 *
 * ⚠ LA PREMIÈRE GAGNE, ET POUR DE BON. Garder la dernière donnerait tout le
 * mérite au dernier lien cliqué, qui est presque toujours celui qu'on s'envoie à
 * soi-même.
 */
export const CLE_PROVENANCE = 'mypaddock.provenance'

export type Provenance = { de: string; quoi: string | null }

/** Un mot court, sans rien qui permette d'y glisser une adresse ou un nom. */
const mot = (x: string | null): string | null =>
  x && /^[a-z0-9][a-z0-9-]{0,39}$/.test(x) ? x : null

export const lireProvenance = (recherche: string): Provenance | null => {
  const p = new URLSearchParams(recherche)
  const de = mot(p.get('de'))
  return de ? { de, quoi: mot(p.get('quoi')) } : null
}

/** Les deux mots tels qu'ils sont rangés. Rien n'est traduit : ce qu'on montre est
 *  exactement ce qui partirait. */
export const direLaProvenance = (p: Provenance): string => p.quoi ? `${p.de} · ${p.quoi}` : p.de

type Magasin = Pick<Storage, 'getItem' | 'setItem'>

export const provenanceRetenue = (m: Magasin): Provenance | null => {
  try {
    const p = JSON.parse(m.getItem(CLE_PROVENANCE) ?? 'null') as Partial<Provenance> | null
    const de = mot(p?.de ?? null)
    return de ? { de, quoi: mot(p?.quoi ?? null) } : null
  } catch { return null }
}

export const retenirProvenance = (m: Magasin, recherche: string): Provenance | null => {
  const deja = provenanceRetenue(m)
  if (deja) return deja
  const p = lireProvenance(recherche)
  if (!p) return null
  try { m.setItem(CLE_PROVENANCE, JSON.stringify(p)) } catch { /* navigation privée */ }
  return p
}
