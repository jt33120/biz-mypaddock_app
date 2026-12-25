---
title: "PRD — MyPaddock, relance 2027"
status: final
created: 2026-12-25
updated: 2026-12-25
extends: ../prd-MyPaddock-2026-08-18/prd.md
sources:
  - ../../briefs/brief-MyPaddock-2026-12-25/brief.md
  - ../../critique-2026-12-25.md
  - ../../research/market-relance-2027-2026-12-25/research.md
---

# PRD — MyPaddock, relance 2027

## 0. Statut de ce document

Il **prolonge** le PRD du 18 août. Les exigences FR-1 à FR-62 et NFR-1 à NFR-19 restent en vigueur,
sauf les trois points du §7. La numérotation reprend à FR-63, NFR-20 et QO-13.

Rédigé sans Julian : ce qui est déduit et non demandé porte la marque `[HYPOTHÈSE]`.

## 1. Vision

Un pilote pose sa saison en décembre, sait ce qu'elle coûte, et retrouve chaque date dans son carnet
le jour venu, moto prête.

## 2. Parcours

**UJ-7 — Karim pose sa saison.** Dimanche soir de janvier, canapé, six onglets ouverts. Il ajoute
Nogaro et Lédenon, met les prix, coche « retenue » sur quatre dates. Il lit : *6 journées, 870 €
d'inscriptions, 2 340 € avec la route et les pneus.* Un pack l'intéresse : l'écran lui dit qu'il se
rentabilise à partir de sept journées, il en a cinq. Il laisse le pack.

**UJ-8 — Karim envoie sa saison.** Il partage le lien dans le groupe. Son pote l'ouvre sans rien
installer, coche deux dates, voit ce que ça lui coûterait et garde le tout.

**UJ-9 — Sandrine remplit ses journées.** Elle organise neuf dates par an. Elle reçoit un message
avec un lien déjà fait à partir de son calendrier public. Elle corrige un prix, le met dans sa lettre
d'information. Ses pilotes cochent leurs dates ; pour réserver, ils arrivent sur son site à elle.

**UJ-10 — Julian prospecte sans y passer sa vie.** Une fois par semaine il trouve quelques brouillons
prêts. Il en corrige un, en jette un, envoie les autres. Aucun message ne part sans lui.

## 3. Exigences fonctionnelles

### 3.1 Le plan de saison

- **FR-63. Poser une date tient en trois champs** : circuit, date, nombre de jours. Tout le reste est
  facultatif et se complète plus tard.
- **FR-64. Trois états, déclarés par le pilote** : à l'étude, retenue, réservée. Le produit n'en
  déduit aucun.
- **FR-65. Un prix a une date de fin.** On peut noter jusqu'à quand il vaut et ce qu'il devient
  ensuite. Passé ce jour, l'écran affiche le nouveau prix et le dit. **Aucun compte à rebours.**
- **FR-66. Ce qui vient à côté de l'inscription** (route, pneus, nuit, repas) est un montant par date.
  Le produit propose ce que la dernière journée vécue sur ce circuit a réellement coûté hors
  inscription, en nommant la journée. C'est un report, pas une prévision (FR-56).
- **FR-67. Le total dit d'abord ce qui lui manque.** « 2 dates sans prix » se lit avant le montant.
  Le total distingue ce qui est réservé, retenu et à l'étude.
- **FR-68. Le plafond se pose pour n'importe quelle année**, depuis le plan. Il s'affiche à côté du
  total, sans soustraction, sans jauge, sans couleur d'alerte.
- **FR-69. Un pack se vérifie sur ses propres dates.** Prix du pack, nombre de journées comprises,
  circuit concerné s'il y en a un. L'écran dit combien coûtent ces dates à l'unité, combien coûte le
  pack, et à partir de combien de journées il devient gagnant.
- **FR-70. « C'est réservé » ouvre la journée au carnet.** Une journée à venir naît par jour roulé,
  et, si le pilote dit avoir payé, une seule dépense d'engagement. Une date déjà au carnet n'est
  jamais doublée.
- **FR-71. Une saison se reprend** depuis un lien, un fichier de saison ou un agenda (`.ics`). Rien ne
  s'écrit avant que le pilote ait coché. Une date déjà connue est signalée et décochée.
- **FR-72. Une saison s'emporte** : en agenda, avec si on le veut le dernier jour de chaque tarif ; en
  lien, **sans** les prix payés, les notes ni ce qui vient à côté. Le plan figure dans l'export
  complet.

### 3.2 La page publique « Ma saison »

- **FR-73. Elle marche sans compte, sans installation, et hors ligne une fois ouverte.**
- **FR-74. Elle rend un chiffre dès l'ouverture**, avec des valeurs de départ modifiables. Chaque
  poste montre la fourchette publiée et sa source.
- **FR-75. Ce qu'on y saisit ne quitte pas l'appareil.** Le partage passe par le fragment de l'adresse,
  que le navigateur n'envoie jamais au serveur.
- **FR-76. « Garder dans mon carnet »** ouvre l'application sur la reprise (FR-71).
- **FR-77. Un lien d'organisateur se présente** : son nom, la date de relevé, et pour chaque journée
  le lien vers sa propre page de réservation. Le produit n'encaisse rien.

### 3.3 L'accueil d'un inconnu

- **FR-78. L'accueil dit en une phrase ce que fait le produit** tant que rien n'est saisi.
- **FR-79. Aucune donnée du fondateur n'est proposée à quelqu'un d'autre.**
- **FR-80. Une journée à venir ne demande rien de ce qui n'a pas eu lieu** : ni crash, ni session, ni
  récapitulatif, ni visibilité du chrono.
- **FR-81. Les dates se lisent en français** partout où un pilote les lit.
- **FR-82. La saison affichée est celle de la prochaine date**, à défaut celle où tomberait une place
  réservée aujourd'hui, soixante jours plus loin. C'est un état des données puis un délai de
  réservation, jamais un test sur le mois (FR-53).

### 3.4 D'où viennent les gens

- **FR-83. La première provenance est retenue** sur l'appareil (`de`, `quoi`) et n'accompagne que la
  création d'un compte. Elle se lit dans « Mon compte » et s'efface avec le reste.

### 3.5 La prospection

- **FR-84. La machine prépare, l'humain envoie.** Aucun message ne part sans relecture.
- **FR-85. Un contrôle passe avant la relecture** : qui écrit, comment refuser, adresse
  professionnelle, absence de promesse interdite, lien valide, liste d'opposition, plafond du jour.
- **FR-86. Le lien d'un organisateur n'est diffusé par personne d'autre avant son accord.**
- **FR-87. La règle d'arrêt est écrite avant le premier envoi** et la compétence la vérifie.

## 4. Exigences non fonctionnelles

- **NFR-20.** La page publique pèse au plus **120 Ko compressés**, code et styles compris, et se lit en
  moins de 2,5 s en 4G lente.
- **NFR-21.** L'installation télécharge au plus **3,5 Mo** (8,9 Mo aujourd'hui).
- **NFR-22.** Aucune table synchronisée nouvelle n'est livrée sans porte : tant que le serveur ne la
  connaît pas, elle ne peut ni perdre une ligne ni bloquer la file d'envoi.
- **NFR-23.** Le banc est vert sur n'importe quelle machine et à n'importe quelle date.
- **NFR-24.** La page publique n'appelle aucun tiers et ne dépose aucun cookie.

## 5. Ce qu'on ne fait pas

Paiement, réservation, commission, notification, relance, agrégation automatique de calendriers,
envoi sans relecture, publicité, écriture à des particuliers trouvés en ligne, gestion pour
organisateur.

## 6. Mesures

| Mesure | D'où elle vient |
|---|---|
| Saisons posées par Julian | son carnet |
| Comptes par provenance | métadonnées du compte, une requête SQL |
| Réponses et diffusions d'organisateurs | base de prospection, hors du produit |

**Contre-mesures, à ne pas optimiser :** nombre de messages envoyés, temps passé sur la page, nombre
de dates posées par pilote. Une saison plus chargée n'est pas un succès du produit.

## 7. Ce que ce document modifie

| Clause d'août | Devient |
|---|---|
| FR-55, « aucune prévision » au plan de l'argent | un total de prix saisis est permis ; toute extrapolation reste interdite |
| §9, outils d'organisateur exclus | un lien de saison est permis ; toute gestion reste exclue |
| §9, NanoCorp après preuve d'usage | essai borné après un premier lot manuel ; QO-11 inchangée |

## 8. Questions ouvertes

| # | Question | Bloque |
|---|---|---|
| QO-13 | Le nom public. QO-1 l'interdit, `src/product.ts` le dit arrêté. | tout ce qui est public |
| QO-14 | Domaine et SMTP. | comptes d'inconnus, courriels |
| QO-15 | Prospection : maison, NanoCorp, ou les deux en parallèle ? | épique 27, second lot |
| QO-16 | Le dépôt reste-t-il public ? La stratégie s'y lit. | rien, mais à décider avant de prospecter |
| QO-17 | Seuils et règle d'arrêt. | premier envoi |

## 9. Hypothèses

- `[HYPOTHÈSE]` Six journées par défaut sur la page : milieu de la fourchette « loisir » publiée.
- `[HYPOTHÈSE]` Une date du plan peut durer un à quatre jours.
- `[HYPOTHÈSE]` Un seul changement de tarif à venir par date suffit ; aucun organisateur relevé n'en
  demande plus à un instant donné.
