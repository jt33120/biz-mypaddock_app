/* JOUR OU NUIT, DÉCIDÉ AVANT LE PREMIER DESSIN.
 *
 * Un fichier à part et non une ligne dans la page : la politique de sécurité refuse
 * tout script écrit dans le document, et elle a raison. Il est posé dans l'en-tête,
 * donc lu avant que quoi que ce soit se peigne : sans lui, une application réglée
 * sur Nuit s'ouvrirait en blanc dans un paddock éteint, puis basculerait.
 *
 * Le réglage vit dans Compte (`src/theme.ts`). « Auto » suit le téléphone, y compris
 * quand il bascule tout seul au coucher du soleil, application ouverte.
 */
;(function () {
  'use strict'
  var CLE = 'mypaddock.theme'
  var sombre = window.matchMedia('(prefers-color-scheme: dark)')
  var garde = function () { try { return localStorage.getItem(CLE) } catch { return null } }
  /** `choix` est passé en main propre par le réglage : un navigateur qui refuse le
   *  stockage n'oublie le choix qu'à la fermeture, pas à la seconde où on le fait. */
  var choix = garde()
  var poser = function () {
    document.documentElement.dataset.theme = choix === 'jour' || choix === 'nuit' ? choix
      : sombre.matches ? 'nuit' : 'jour'
  }
  poser()
  sombre.addEventListener('change', poser)
  window.addEventListener('mypaddock:theme', function (e) { choix = e.detail; poser() })
  // Un second onglet ouvert sur la même application change avec le premier.
  window.addEventListener('storage', function (e) {
    if (e.key === CLE || e.key === null) { choix = garde(); poser() }
  })
})()
