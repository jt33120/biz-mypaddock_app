/** SUR COMBIEN DE LETTRES SE RÈGLE LA TAILLE DU NOM. « Nogaro » tient en très grand ;
 *  « Croix-en-Ternois » se coupe en deux lignes plutôt que de rapetisser, et c'est la
 *  plus longue des deux qui décide. */
export const lettres = (nom: string): number => {
  if (nom.length <= 11) return nom.length
  return [...nom.matchAll(/[\s-]/g)].reduce((mieux, m) => Math.min(mieux,
    Math.max(m.index + (m[0] === '-' ? 1 : 0), nom.length - m.index - 1)), nom.length)
}
