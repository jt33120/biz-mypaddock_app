---
title: "Expérience — relance 2027"
status: final
created: 2026-12-25
updated: 2026-12-25
extends: ../ux-MyPaddock-2026-08-18/EXPERIENCE.md
sources:
  - ../../prds/prd-MyPaddock-2026-12-25/prd.md
---

# Expérience — relance 2027

L'identité visuelle ne change pas : c'est celle qui tourne aujourd'hui (`src/styles/night-tokens.css`).
Ce document ne décrit que ce qui s'ajoute.

## Où ça vit

| Surface | Entrée | Moment |
|---|---|---|
| **Plan de saison** (dans l'application) | accueil, onglet Roulages | canapé, réseau, deux mains |
| **Reprise d'une saison** | lien reçu, fichier, bouton du plan | premier contact ou retour |
| **Ma saison** (page publique `/saison`) | lien partagé, lettre d'un organisateur | navigateur d'un téléphone, sans compte |

Le plan n'est pas un moment de paddock. On y a du temps et du réseau : la densité est permise, le
clavier aussi. Les cibles restent à 44 px au moins.

## Le plan de saison

De haut en bas :

1. **Le titre et l'année** : « Ma saison 2027 », avec l'année d'avant et d'après à un tap.
2. **Ce qui manque, puis le total.** « 2 dates sans prix » ; puis `6 journées · 870 €` d'inscriptions
   et `2 340 €` avec ce qui vient à côté. Le plafond se lit en dessous, sans soustraction.
3. **Les dates, dans l'ordre.** Une ligne : jour en français, circuit, organisateur, prix, état. Les
   journées déjà au carnet y figurent aussi : une saison, une liste.
4. **Ajouter une date**, puis **Vérifier un pack**, **Envoyer**, **Mettre dans mon agenda**,
   **Reprendre une saison**.

### États

| Situation | Ce qui se lit |
|---|---|
| Aucune date | « Pose ta première date. Circuit et jour suffisent. » |
| Prix périmé | « 130 € jusqu'au 26 février, 160 € depuis. » |
| Prix qui va changer | « 130 € jusqu'au 26 février, puis 160 €. » |
| Date réservée | la journée s'ouvre dans le carnet, la préparation prend le relais |
| Date passée jamais roulée | la ligne reste, grisée. Aucun reproche, aucune question. |
| Plan gardé sur ce seul téléphone | « Ce plan vit sur ce téléphone. Emporte-le pour ne pas le perdre. » |

### Mots

| On écrit | On n'écrit pas |
|---|---|
| journée, roulage | trackday |
| à l'étude, retenue, réservée | statut, pipeline |
| à côté (route, pneus, nuit, repas) | coûts indirects |
| plafond | objectif, reste à dépenser |
| jusqu'au 26 février | plus que 12 jours |

## La page « Ma saison »

Un écran de téléphone, dans l'ordre :

1. **Le chiffre** : « Ta saison 2027 : 2 640 € pour 6 journées ». Il est là dès l'ouverture.
2. **De quoi il est fait** : une ligne par poste, un moins, un plus, la fourchette publiée dessous.
3. **Tes dates** : facultatif. Dès qu'une date a un prix, il remplace la valeur de départ.
4. **Garder dans mon carnet**, puis **Envoyer** et **Mettre dans mon agenda**.
5. En pied : d'où viennent les fourchettes, et « rien de ce que tu écris ici ne quitte ton téléphone ».

**Ouverte par un lien**, la page commence par les dates : « Les journées 2027 de *Nom de
l'organisateur* » ou « La saison de *Prénom* », cases à cocher, total qui suit les cases.

## Une journée à venir

Elle montre sa préparation, son coût, la tenue et les photos. Elle ne montre ni crash, ni session, ni
récapitulatif, ni visibilité du chrono : ces questions arrivent le jour même.

## L'accueil

Rien de saisi : une phrase, « Pose ta saison, sache ce qu'elle coûte, garde ta moto prête », puis deux
portes : **Poser ma saison** et **Entrer au garage**. Le slogan reste, en second.

Des dates au plan et aucune journée au carnet : la prochaine date du plan prend la place de la
prochaine journée.

## Accessibilité

- Chaque montant se lit avec son objet : « inscription, 135 euros, jusqu'au 26 février ».
- L'état d'une date ne repose jamais sur la couleur seule.
- Les plus et les moins sont de vrais boutons, avec leur poste dans le nom.
- La page publique se lit sans animation.

## Second ordre

- **Voir le total peut décourager.** On montre toujours de quoi il est fait et comment le corriger, et
  on ne commente jamais le montant.
- **Partager une saison peut pousser à en faire plus.** Le lien ne montre ni nombre de journées des
  autres, ni classement.
- **Un pack rentable pousse à ajouter des dates.** L'écran donne le seuil et la date des journées déjà
  posées ; il ne propose jamais d'en ajouter.
