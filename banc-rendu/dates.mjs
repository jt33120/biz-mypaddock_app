/**
 * LE JOUR TEL QU'IL DOIT SE LIRE — « vendredi 25 décembre » (FR-81).
 *
 * Composé par `Intl`, jamais par le produit : un essai qui demanderait la date
 * attendue à `src/plan/ecrit.ts` donnerait raison à n'importe quelle faute de
 * `src/plan/ecrit.ts`. L'année n'est écrite que si elle n'est pas en cours.
 */
export const enFrancais = (jour) => {
  const cetteAnnee = new Date().toLocaleDateString('fr-CA').slice(0, 4)
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
    ...(jour.slice(0, 4) === cetteAnnee ? {} : { year: 'numeric' }),
  }).format(new Date(jour + 'T12:00:00Z')).replace(/ 1 /, ' 1er ')
}
