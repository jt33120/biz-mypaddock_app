---
title: "DESIGN — Livrée"
name: "Livrée"
description: "La bande colorée d'un carénage, un titre en italique gras, une donnée par ligne. De jour et de nuit."
status: final
created: 2026-12-26
updated: 2026-12-26
supersedes: ../ux-MyPaddock-2026-08-18/DESIGN.md
sources:
  - ./EXPERIENCE.md
  - ../../../../design/tokens.json

colors:
  fond: "#f3f4f6"
  fond-nuit: "#0b0c0f"
  surface: "#ffffff"
  surface-nuit: "#17191e"
  encre: "#101216"
  encre-nuit: "#f4f5f7"
  encre-2: "#4a505b"
  encre-2-nuit: "#b4bac4"
  encre-3: "#5c636f"
  encre-3-nuit: "#9ba2ae"
  marque: "#c8101c"
  marque-nuit: "#d61521"
  bande: "#101216"
  bande-nuit: "#1d2127"
  turquoise: "#2a9db8"
  mieux: "#0b657a"
  mieux-nuit: "#6ccbe0"
  plus-lent: "#7a5000"
  plus-lent-nuit: "#e7b879"
  alerte: "#9a3412"
  alerte-nuit: "#ff9a6b"
  scene: "#2b3038"

typography:
  affichage: { fontFamily: "Barlow Condensed", fontWeight: 800, fontStyle: italic }
  texte: { fontFamily: "Barlow", fontWeight: "500 / 600" }

rounded:
  DEFAULT: "0"

spacing:
  bord: "20px"
  cible-min: "48px"
  cible-primaire: "56px"

components:
  bande: { background: "{colors.bande}", pente: "min(7.2vw, 56px)" }
  bouton-premier: { background: "{colors.marque}", height: "{spacing.cible-primaire}" }
  ligne-date: { case: "62px", height: "76px" }
---

# DESIGN — Livrée

Choisie par Julian le 26 décembre 2026 parmi trois directions dessinées, avec un mode nuit. Elle
remplace **Attract Mode** (août) et **Garage Studio** (septembre), qui restent au dossier.

Les valeurs exactes vivent dans [`design/tokens.json`](../../../../design/tokens.json). Ce document
dit pourquoi ; [`design/design-spec.md`](../../../../design/design-spec.md) dit comment on y touche.

## Brand & Style

L'application porte la livrée de la moto : du rouge, du noir, un trait turquoise, et la coupe en
biais d'un carénage. On doit reconnaître l'écran à deux mètres, sur un réservoir.

- **Une bande par écran.** Rouge à l'accueil, noire ailleurs. Elle porte le titre et, à droite, le
  nombre de l'écran : un total, un chrono, un compte.
- **Une donnée par ligne.** Quand, où, combien. Le reste est dans la fiche.
- **La moto du pilote est la seule image.** Le garage la montre en scène, l'accueil montre la piste.

## Colors

Chaque couleur a un seul métier.

| Couleur | Ce qu'elle dit |
|---|---|
| `marque` | Le premier geste de l'écran, l'onglet où l'on est, une place réservée, un record sur la courbe |
| `encre` pleine | Un choix fait : une puce prise, une date retenue |
| `turquoise` | Un trait, jamais un état |
| `mieux`, `plus-lent` | Un écart de chrono, toujours avec son signe |
| `alerte` | Ce qui détruit et ce qui a échoué. Un orangé brique, avec un contour et un mot |

**Le rouge est devenu la marque : il ne peut plus dire « danger ».** L'ancienne règle le réservait à ce
qui détruit. Ce qui détruit change donc de couleur et de forme : contour brique, mot écrit, jamais
un aplat.

**Aucune couleur ne porte un sens seule.** L'état d'une date se lit dans sa case et s'écrit à côté.

### Jour et nuit

Le même dessin, deux jeux de couleurs. **Auto** suit le téléphone, **Jour** et **Nuit** tiennent
contre lui ; le réglage est dans Compte et reste sur l'appareil. La nuit n'inverse pas le jour : le
fond est presque noir, la bande est plus claire que le fond, et le rouge monte d'un ton. Un portrait
détouré garde la même scène gris foncé dans les deux : une moto noire se perdait sur du noir.

## Typography

- **Barlow Condensed**, italique 800 : un circuit, un chrono, un prix, un titre, un bouton.
- **Barlow**, 500 et 600 : tout ce qui se lit.

Deux familles, trois fichiers, servis par l'application. Aucune autre graisse n'existe, et le
navigateur n'en fabrique pas. Licence libre (SIL OFL).

Un libellé commence par une majuscule et n'est jamais tout en capitales. Seule exception : le nom du
prochain circuit, à l'accueil.

## Layout & Spacing

Largeurs vérifiées : 390, 768 et 1440 px, plus 320 à 375 pour la barre d'onglets. Rien ne déborde.

- Cible de doigt : 48 px, 56 pour le premier geste. 44 px pour les gestes rares.
- **Un rang de boutons est une grille.** Jamais des boutons larges comme leur mot.
- Un formulaire garde une largeur de lecture (760 px), même sur un grand écran.
- Sur grand écran, l'accueil et la saison passent à deux colonnes.

## Elevation & Depth

Aucune ombre, aucun flou, aucun dégradé. Une surface se détache par sa valeur.

## Shapes

Angles droits partout, sauf l'onglet actif (8 px). La coupe en biais sert à la bande, aux plaques
(compte à rebours, numéro de course, rang d'une étape) et aux barres, nulle part ailleurs.

## Components

- **Bande** (`Entete`) : retour, titre, sous-titre, nombre à droite.
- **Ligne de date** (`LigneDate`) : la même dans le plan, dans le carnet et sur la page publique.
- **Plaque** : « 30 jours avant ». C'est un fait, jamais « plus que 30 jours ».
- **Bouton premier** : un seul par écran, rouge plein. Les autres ont un contour ou un fond neutre.
- **Destructif** : contour brique, dernier de la fiche, toujours confirmé.
- **Repli** (`TeteRepli`) : un titre, une ligne d'état, un plus ou un moins.

## Do's and Don'ts

| Faire | Ne pas faire |
|---|---|
| Un seul bouton rouge plein par écran | Deux gestes rouges qui se disputent |
| Écrire l'état à côté de sa couleur | Une pastille sans mot |
| « Retirer cette journée », contour brique | Un bouton rouge pour effacer |
| « Reste 722 € », à l'accueil, sous le plafond posé | Commenter un dépassement |
| Une icône et son mot | Un pictogramme seul dans la barre |
| Angles droits | Une carte arrondie, une ombre |
