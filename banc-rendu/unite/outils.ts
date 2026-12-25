/** Les quatre outils des essais unitaires, partagés par les fichiers d'essais. */
export type Resultat = { titre: string; ok: boolean; detail: string }
export const resultats: Resultat[] = []

export const doit = (titre: string, fn: () => void | Promise<void>) => async () => {
  try { await fn(); resultats.push({ titre, ok: true, detail: '' }) }
  catch (e) { resultats.push({ titre, ok: false, detail: (e as Error).message }) }
}
export const egal = (obtenu: unknown, attendu: unknown, quoi = '') => {
  const a = JSON.stringify(obtenu), b = JSON.stringify(attendu)
  if (a !== b) throw new Error(`${quoi}${quoi ? ' : ' : ''}obtenu ${a}, attendu ${b}`)
}
export const vrai: (c: boolean, quoi: string) => asserts c = (c, quoi) => {
  if (!c) throw new Error(quoi)
}
