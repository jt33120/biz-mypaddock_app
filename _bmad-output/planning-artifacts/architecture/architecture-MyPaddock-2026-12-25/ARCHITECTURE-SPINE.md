---
name: 'MyPaddock — relance 2027'
type: architecture-spine
purpose: build-substrate
altitude: feature
paradigm: 'cœur de calcul pur, partagé par deux coques : l''application locale-d''abord et une page statique sans serveur'
scope: "Plan de saison, page publique, reprise et emport, provenance, prospection"
status: final
created: '2026-12-25'
updated: '2026-12-25'
binds: [FR-63..FR-87, NFR-20..NFR-24]
parent: ../architecture-MyPaddock-2026-08-18/ARCHITECTURE-SPINE.md
---

# Architecture Spine — relance 2027

## Hérité, non négociable

AD-1 à AD-20 de l'épine d'août. En particulier : identifiants v7 posés par le client (AD-14), aucun
secret dans la PWA (AD-15), la récolte n'écrit jamais chez un pilote (AD-12), aucun test sur un mois
(AD-8), la mesure passe par le chemin d'écriture normal (AD-16, AD-20).

## Paradigme

Un **cœur pur** (`src/plan/`) : dates, prix, total, pack, lien, agenda. Il ne connaît ni React, ni la
base, ni le réseau. Deux coques s'en servent.

```mermaid
graph LR
  subgraph Page publique
    P["/saison<br/>statique, sans compte"]
  end
  subgraph Application
    E["Plan de saison"] --> D["src/db/plan.ts"] --> L[("SQLite local")]
    L -.->|porte fermée par défaut| S[("Supabase")]
  end
  C["src/plan — cœur pur"]
  P --> C
  E --> C
  P -->|"fragment d'adresse"| E
  O["Organisateur"] -->|"lien de saison"| P
  M["Prospection<br/>hors du produit"] -->|"fabrique le lien"| O
```

## Invariants

### AD-21 — Une date vit à un seul endroit à la fois
- **Binds:** FR-64, FR-70
- **Prevents:** Qu'une journée compte deux fois au total.
- **Rule:** Le plan porte des projets, `roulage` porte des journées. La clé commune est **le jour, puis le
circuit**. Dès qu'un `roulage` existe à ce jour et à ce circuit, c'est lui qui fait foi ; la ligne du plan
ne fournit plus que son prix et son organisateur. À un autre circuit, seule une date **réservée** est
absorbée : un simple projet reste un projet et ne prête pas son prix. Aucune clé étrangère entre les deux.

### AD-22 — Une table synchronisée neuve naît derrière une porte
- **Binds:** NFR-22
- **Prevents:** Qu'une table absente du serveur bloque la file d'envoi (`PGRST205`) ou fasse disparaître une ligne au premier point de contrôle.
- **Rule:** `plan_journee_local` est toujours déclarée, locale, jamais envoyée. `plan_journee` n'entre
au schéma, à l'ordre d'envoi et à l'adoption que si `VITE_PLAN_SYNCHRONISE=oui`. À l'ouverture de la
porte, les lignes locales passent dans la table synchronisée en une transaction, une seule fois. Tant
que la porte est fermée, l'écran dit que le plan ne vit que sur ce téléphone.  Ordre d'ouverture : migration, puis `powersync deploy`, puis la variable.

### AD-23 — Le calcul est pur et unique
- **Binds:** FR-65 à FR-69, FR-74
- **Prevents:** Que la page et l'application annoncent deux totaux.
- **Rule:** Aucun total, prix du jour ou seuil de pack ne se calcule hors de `src/plan/`. Le jour courant
est un paramètre, jamais lu dans le cœur.

### AD-24 — Le lien porte sa version et rien d'intime
- **Binds:** FR-71, FR-72, FR-75, FR-77
- **Prevents:** Un lien illisible dans un an, et une fuite.
- **Rule:** Le contenu vit dans le **fragment** (`#s=`), en JSON compact, comprimé (version 2)
puis encodé en base64url, avec un numéro de version en tête. La version 1, sans compression, se lit
toujours. Le contenu déplié est borné. Un lien inconnu ou abîmé s'annonce, il ne casse pas l'écran. Le partage
n'écrit jamais de prix payé, de note, ni de montant « à côté ». Tout ce qui vient d'un lien est traité
comme du texte étranger : longueurs bornées, adresses `https` seulement, aucun HTML.

### AD-25 — La page publique n'a ni base, ni compte, ni tiers
- **Binds:** FR-73, NFR-20, NFR-24
- **Prevents:** Qu'elle grossisse jusqu'au poids de l'application.
- **Rule:** Entrée de construction séparée. Elle n'importe ni PowerSync, ni Supabase, ni `src/db/`. Un
essai le vérifie sur le paquet construit, avec son poids.

### AD-26 — La provenance est un mot, retenu une fois
- **Binds:** FR-83
- **Prevents:** Un second canal de mesure.
- **Rule:** Au plus deux mots courts (`de`, `quoi`), lus dans l'adresse à la première visite, gardés sur
l'appareil, joints aux métadonnées du compte à sa création. Aucun autre envoi.

### AD-27 — La prospection vit hors du produit
- **Binds:** FR-84 à FR-87
- **Prevents:** Que des données de prospects entrent dans la base des pilotes ou dans un dépôt public.
- **Rule:** Le dépôt porte la méthode, les gabarits et le contrôle. Les contacts vivent dans l'espace
privé de Julian. Aucun fichier de contacts n'est versionné ; un essai le garde.

### AD-28 — Un exécutant extérieur ne reçoit que du public
- **Binds:** le choix QO-15
- **Prevents:** Qu'un prestataire (NanoCorp ou autre) devienne dépositaire du produit.
- **Rule:** Il reçoit l'offre, les règles, une adresse avec sa provenance. Jamais le code, une clé, la
base, la boîte de Julian ni un contact déjà écrit. Tout ce qu'il produit se mesure chez nous.

## Semence

| Quoi | Où |
|---|---|
| Cœur | `src/plan/` |
| Accès aux données | `src/db/plan.ts` |
| Écrans | `src/ecrans/Plan.tsx`, `src/ecrans/Reprise.tsx` |
| Page publique | `saison.html`, `src/saison/` |
| Migration | `supabase/migrations/20261225000001_…sql` |
| Prospection | `.claude/skills/prospection/`, `scripts/prospection/` |

## Différé

- **Agrégation de calendriers dans la page** : elle demande l'accord des sources. Revisiter après les
  premières réponses d'organisateurs.
- **Aperçu de partage par lien** : le fragment n'atteint pas le serveur, donc l'image d'aperçu est la
  même pour tous. Revisiter si le taux d'ouverture le justifie.
- **Compte organisateur** : tant qu'un lien suffit, il n'y en a pas.
- **Découpage de `src/App.tsx`** : tout écran neuf naît dans son fichier ; l'ancien se découpe quand on
  y touche.
