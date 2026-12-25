/**
 * CE QUI SORT DE L'ÉCRAN — un lien, un fichier.
 *
 * Le carnet et la page publique s'en servent tous les deux, donc ce fichier
 * n'importe ni la base ni le compte (AD-25). Rien ne part d'ici vers un serveur :
 * le partage est celui du téléphone, le fichier s'enregistre chez le pilote.
 */

/** `annule` n'est pas une erreur : fermer la feuille de partage est un choix. */
export type Sortie = 'partage' | 'copie' | 'annule' | 'refus'

export const copier = async (texte: string): Promise<Sortie> => {
  try { await navigator.clipboard.writeText(texte); return 'copie' } catch { return 'refus' }
}

export const envoyerLien = async (url: string, title: string): Promise<Sortie> => {
  const charge: ShareData = { title, url }
  if (navigator.canShare?.(charge)) {
    try { await navigator.share(charge); return 'partage' }
    catch (e) { if ((e as Error).name === 'AbortError') return 'annule' }
  }
  return copier(url)
}

/** Au doigt, la feuille du système sait ouvrir un agenda ou ranger un fichier.
 *  À la souris, on attend un téléchargement. */
export const sortirFichier = async (contenu: string, nom: string, type: string): Promise<Sortie> => {
  const fichier = new File([contenu], nom, { type })
  const charge: ShareData = { files: [fichier] }
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(charge)) {
    try { await navigator.share(charge); return 'partage' }
    catch (e) { if ((e as Error).name === 'AbortError') return 'annule' }
  }
  const url = URL.createObjectURL(fichier)
  const a = document.createElement('a')
  a.href = url; a.download = nom
  document.body.append(a); a.click(); a.remove()
  // Safari ne lit le fichier qu'après le clic : le retirer tout de suite rendrait
  // un fichier vide.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'partage'
}
