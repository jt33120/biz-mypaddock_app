# Livrée — comment on y touche

Le contrat visuel est
[`DESIGN.md`](../_bmad-output/planning-artifacts/ux-designs/ux-MyPaddock-2026-12-25/DESIGN.md) : quelles
couleurs, quelles formes, et pourquoi. Ici, où ça vit et comment on le change.

## Une valeur se change à un seul endroit

[`tokens.json`](tokens.json) porte les deux jeux de couleurs (`jour`, `nuit`) et ce qu'ils partagent.

```sh
npm run design:tokens
```

écrit `src/styles/jetons.css` et les couleurs d'ouverture de `index.html`. Ces deux-là ne se corrigent
jamais à la main. La commande tourne aussi avant chaque construction.

## Les feuilles

| Feuille | Ce qu'elle habille |
|---|---|
| `jetons.css`, `polices.css` | les valeurs, les trois fichiers de police |
| `systeme.css` | bande, boutons, champs, puces, blocs, barre d'onglets : ce que tous les écrans partagent |
| `lignes.css` | une date sur une ligne, une case à cocher |
| `accueil`, `garage`, `chantier`, `plan`, `compte` | ce qu'un seul écran a en propre |
| `page-saison.css` | la page publique, qui ne charge pas le reste |

Une classe nue ne se déclare qu'une fois, toutes feuilles confondues : un essai le vérifie.

## Jour et nuit

`public/theme.js` pose `data-theme` avant le premier dessin ; il est à part parce que la politique de
sécurité refuse un script écrit dans la page. `src/theme.ts` écrit le réglage de Compte et accorde la
barre du navigateur à la bande. Le choix reste sur l'appareil et s'efface avec le reste.

Une couleur nouvelle s'écrit donc **deux fois** dans `tokens.json`, et l'écran se regarde deux fois.

## Les pièces à réutiliser

- `Entete` — la bande : `titre`, `sous`, `retour`, `droite`. Tout écran commence par elle.
- `LigneDate` — le plan, le carnet et la page publique.
- `TeteRepli` — un volet qui s'ouvre.
- `Icones.tsx` — la seule porte des icônes, tirées de Lucide.

## Ce qui se vérifie avant de livrer

390, 768 et 1440 px, de jour et de nuit : rien ne déborde, tout texte tient 4,5 pour 1 (3 pour 1 à
partir de 24 px), toute cible fait 44 px. Les mesures du 26 décembre sont dans
[`VERIFICATION.md`](VERIFICATION.md).
