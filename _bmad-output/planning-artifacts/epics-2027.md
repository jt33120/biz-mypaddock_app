---
title: "Épiques — relance 2027"
status: active
created: 2026-12-25
updated: 2026-12-25
extends: epics.md
stepsCompleted: [1, 2, 3, 4]
inputDocuments:
  - prds/prd-MyPaddock-2026-12-25/prd.md
  - ux-designs/ux-MyPaddock-2026-12-25/EXPERIENCE.md
  - architecture/architecture-MyPaddock-2026-12-25/ARCHITECTURE-SPINE.md
---

# Épiques — relance 2027

Suite de `epics.md` (épiques 0 à 23). Chaque récit dit s'il **demande Julian** : c'est la seule rareté
qui compte. Aucun effort n'est estimé en durée.

## Couverture

| Épique | Exigences | Demande Julian |
|---|---|---|
| 24 · La saison se pose | FR-63 à FR-70, NFR-22 | pour ouvrir la synchronisation |
| 25 · La page « Ma saison » | FR-71 à FR-77, NFR-20, NFR-24 | non |
| 26 · Un inconnu comprend | FR-78 à FR-83 | non |
| 27 · Prospecter proprement | FR-84 à FR-87 | relecture, envoi, choix de l'outil |
| 28 · Un banc juste, une installation légère | NFR-21, NFR-23 | non |
| 29 · Ouvrir la porte | QO-13, QO-14, QO-16 | **entièrement** |
| 30 · La saison qui se nourrit | plus tard | selon les réponses |

**Ordre.** 28 d'abord, parce qu'un banc rouge ne protège rien. Puis 24 et 25 sur le même cœur, 26, 27.
L'épique 29 n'attend que des décisions ; elle précède tout envoi.

---

## Epic 24: La saison se pose

Un pilote pose ses dates en hiver, voit ce qu'elles coûtent et les retrouve au carnet.

### Story 24.1: Le cœur de calcul

En tant que pilote,
je veux un total juste,
afin que je décide sur un vrai chiffre.

**Critères d'acceptation :**

**Étant donné** un prix valable jusqu'au 26 février puis plus cher
**quand** on demande le prix du 26 et celui du 27 février
**alors** le premier rend l'ancien prix et le second le nouveau
**et** une date sans prix compte dans les journées et dans « sans prix », jamais pour zéro euro

**Étant donné** un pack de douze journées et cinq dates concernées
**quand** on le vérifie
**alors** l'écran dit le coût à l'unité, le coût du pack et le nombre de journées à partir duquel il gagne

### Story 24.2: Le plan se garde, derrière une porte

En tant que pilote,
je veux retrouver mon plan,
afin qu'une nouveauté du produit ne me coûte ni une ligne ni ma synchronisation.

**Critères d'acceptation :**

**Étant donné** un serveur qui ne connaît pas encore la table
**quand** je pose des dates puis me connecte
**alors** ma saison réelle se synchronise comme avant, et l'écran dit que le plan vit sur ce téléphone

**Étant donné** la porte qui s'ouvre
**quand** l'application redémarre
**alors** chaque date passe une fois, et une seule, dans la table synchronisée

### Story 24.3: L'écran du plan

En tant que pilote,
je veux poser une date en trois champs,
afin que ma saison tienne en deux minutes.

**Critères d'acceptation :**

**Étant donné** l'écran vide
**quand** je donne un circuit, un jour et un nombre de jours
**alors** la date est au plan, à l'étude, et le total dit qu'il lui manque un prix

### Story 24.4: Réservée, donc au carnet

En tant que pilote,
je veux que ma date réservée devienne une journée à venir,
afin que la préparation de ma moto démarre seule.

**Critères d'acceptation :**

**Étant donné** un week-end de deux jours retenu à 270 €
**quand** je dis « c'est réservé et payé »
**alors** deux journées à venir naissent au carnet et une seule dépense de 270 €
**et** recommencer ne double rien

### Story 24.5: Le plafond de l'année que je regarde

En tant que pilote,
je veux poser mon plafond 2027 en décembre,
afin que je choisisse mes dates avec.

**Critères d'acceptation :**

**Étant donné** le plan 2027 ouvert en décembre 2026
**quand** je pose un plafond
**alors** il s'affiche à côté du total, sans soustraction ni jauge

---

## Epic 25: La page « Ma saison »

Une page publique qui rend un chiffre sans compte, et un lien qui voyage.

### Story 25.1: Un chiffre dès l'ouverture

En tant qu'inconnu,
je veux savoir ce que coûte une saison,
afin que je n'aie rien à installer pour le savoir.

**Critères d'acceptation :**

**Étant donné** la page ouverte pour la première fois
**quand** elle s'affiche
**alors** un total se lit sans aucune saisie, avec ses postes et leurs fourchettes sourcées
**et** aucune requête ne part vers un tiers

### Story 25.2: Le lien de saison

En tant qu'organisateur,
je veux un lien qui porte mes journées,
afin que mes pilotes cochent les leurs et réservent chez moi.

**Critères d'acceptation :**

**Étant donné** un lien d'organisateur
**quand** un pilote l'ouvre
**alors** il lit le nom, la date de relevé, les journées et leurs prix, et le total suit ses cases
**et** un lien abîmé s'annonce sans casser la page

### Story 25.3: L'agenda

En tant que pilote,
je veux ma saison dans mon agenda,
afin que ce soit lui qui me rappelle un tarif, pas l'application.

**Critères d'acceptation :**

**Étant donné** trois dates dont une au tarif qui change
**quand** j'exporte
**alors** le fichier porte trois journées entières et, si je l'ai demandé, le dernier jour du tarif

### Story 25.4: La reprise dans le carnet

En tant que pilote,
je veux garder une saison reçue,
afin que je ne ressaisisse rien.

**Critères d'acceptation :**

**Étant donné** un lien, un fichier de saison ou un agenda
**quand** je l'ouvre dans l'application
**alors** je coche ce que je garde, les dates déjà connues sont signalées et décochées, et rien ne s'écrit avant

---

## Epic 26: Un inconnu comprend

### Story 26.1: L'accueil dit ce que fait le produit

En tant qu'inconnu,
je veux comprendre en une phrase,
afin que je sache si c'est pour moi.

**Critères d'acceptation :**

**Étant donné** une application vide
**quand** je l'ouvre
**alors** une phrase en français dit ce qu'elle fait et deux portes s'offrent : ma saison, mon garage

### Story 26.2: Les données du fondateur restent chez lui

En tant qu'inconnu,
je veux ne trouver que mes données,
afin que mon carnet ne contienne pas les chronos d'un autre.

**Critères d'acceptation :**

**Étant donné** la version publique
**quand** je parcours le garage vide puis rempli
**alors** aucune proposition ne reprend la moto ni la saison du fondateur

### Story 26.3: Une journée à venir ne parle que de l'avenir

En tant que pilote,
je veux une journée à venir sans question sur ce qui n'a pas eu lieu,
afin que l'écran m'aide au lieu de m'interroger.

**Critères d'acceptation :**

**Étant donné** une journée dans trois mois
**quand** je l'ouvre
**alors** ni crash, ni session, ni récapitulatif, ni visibilité du chrono ne s'affichent
**et** tout revient le jour même

### Story 26.4: Des dates et une saison lisibles

En tant que pilote,
je veux lire mes dates en français et la bonne saison,
afin que je ne traduise rien.

**Critères d'acceptation :**

**Étant donné** toutes mes prochaines dates en 2027
**quand** j'ouvre l'application en décembre 2026
**alors** l'en-tête dit « Saison 2027 » et les listes « sam. 10 avril »

### Story 26.5: La provenance d'un inscrit

En tant que fondateur,
je veux savoir quel lien amène un compte,
afin que je continue ce qui marche.

**Critères d'acceptation :**

**Étant donné** une première visite avec une provenance
**quand** la personne crée un compte plus tard
**alors** la première provenance l'accompagne, et elle seule

---

## Epic 27: Prospecter proprement

### Story 27.1: La compétence et ses règles

En tant que fondateur,
je veux une méthode qui prépare mes messages,
afin que je n'aie qu'à relire et envoyer.

**Critères d'acceptation :**

**Étant donné** une base de contacts privée
**quand** je lance la compétence
**alors** elle rend au plus le nombre de brouillons du jour, chacun avec son lien et sa source
**et** elle n'envoie jamais rien

### Story 27.2: Le contrôle avant relecture

En tant que fondateur,
je veux un contrôle automatique,
afin qu'aucun message ne parte hors des règles.

**Critères d'acceptation :**

**Étant donné** un brouillon sans moyen de refuser, ou vers une personne de la liste d'opposition
**quand** le contrôle passe
**alors** il est refusé, avec la raison

### Story 27.3: La fabrique de liens d'organisateur

En tant que fondateur,
je veux un lien fait depuis un tableau de dates,
afin que chaque message apporte quelque chose de fini.

**Critères d'acceptation :**

**Étant donné** un tableau de dates, circuits et prix
**quand** la fabrique tourne
**alors** le lien rendu s'ouvre sur la page avec exactement ces journées

### Story 27.4: Le premier lot (demande Julian)

En tant que fondateur,
je veux vingt organisateurs qualifiés,
afin que je mesure des réponses réelles avant d'automatiser.

**Critères d'acceptation :**

**Étant donné** le nom, le domaine et les seuils tranchés
**quand** le premier lot part à la main
**alors** la règle d'arrêt se lit quatre semaines plus tard

### Story 27.5: L'essai NanoCorp (demande Julian)

> **En réserve.** Julian a choisi notre moteur seul le 25 décembre 2026. Ne pas lancer sans sa demande.

En tant que fondateur,
je veux comparer un exécutant extérieur,
afin que je garde le meilleur des deux.

**Critères d'acceptation :**

**Étant donné** le premier lot lu
**quand** l'essai commence
**alors** il a un plafond, une durée, sa propre provenance et des contacts disjoints des miens

---

## Epic 28: Un banc juste, une installation légère

### Story 28.1: Le banc tourne partout

En tant que constructeur,
je veux un banc portable,
afin qu'un échec parle du produit.

**Critères d'acceptation :**

**Étant donné** une machine sans Chrome de bureau
**quand** je lance le banc
**alors** il trouve un navigateur ou dit lequel il lui faut, et n'attend plus un silence qui ne vient pas

### Story 28.2: Le banc ne périme plus

En tant que constructeur,
je veux des dates relatives,
afin que le banc ne rougisse pas tout seul.

**Critères d'acceptation :**

**Étant donné** n'importe quel jour de l'année
**quand** le banc tourne
**alors** les journées à venir de ses scénarios sont à venir

### Story 28.3: Un seul moteur à télécharger

En tant que pilote,
je veux une installation légère,
afin qu'elle aboutisse au paddock.

**Critères d'acceptation :**

**Étant donné** une première installation
**quand** le téléchargement finit
**alors** il pèse 3,5 Mo au plus et l'application s'ouvre hors réseau

### Story 28.4: Des numéros de migration uniques

En tant que constructeur,
je veux un historique sans collision,
afin qu'une base neuve se construise.

**Critères d'acceptation :**

**Étant donné** le dossier des migrations
**quand** un essai le lit
**alors** deux fichiers portant le même numéro le font échouer, sauf la collision déjà appliquée et nommée

---

## Epic 29: Ouvrir la porte

Tout demande Julian.

### Story 29.1: Le nom public

En tant que fondateur,
je veux un nom à moi,
afin que rien de public ne soit à refaire.

**Critères d'acceptation :**

**Étant donné** une liste courte
**quand** un nom est retenu
**alors** `VITE_APP_NAME` change et tout suit

### Story 29.2: Le domaine, le courriel, les mentions

En tant qu'inconnu,
je veux créer un compte et savoir qui édite,
afin que je confie ma saison.

**Critères d'acceptation :**

**Étant donné** un domaine et un SMTP
**quand** un inconnu s'inscrit
**alors** le courriel arrive et les mentions portent un éditeur et un contact

### Story 29.3: La page devient trouvable

En tant qu'inconnu,
je veux trouver la page par une recherche,
afin que je n'aie pas besoin d'un lien.

**Critères d'acceptation :**

**Étant donné** le nom tranché
**quand** l'indexation s'ouvre
**alors** seule la page publique est indexée, jamais l'application

---

## Epic 30: La saison qui se nourrit

À n'ouvrir qu'avec des réponses d'organisateurs.

### Story 30.1: Les journées publiées dans le plan

En tant que pilote,
je veux choisir dans les calendriers accordés par les organisateurs,
afin que je ne recopie plus rien.

**Critères d'acceptation :**

**Étant donné** un organisateur d'accord
**quand** son calendrier est relevé
**alors** ses journées se proposent au plan avec leur source et leur date

### Story 30.2: L'assistant de saison

En tant que pilote,
je veux demander « quelle date tient dans mon budget »,
afin que je choisisse plus vite.

**Critères d'acceptation :**

**Étant donné** un plan, un plafond et un carnet
**quand** je pose la question
**alors** la réponse cite mes propres lignes, sans rien inventer
