---
name: prospection
description: Prépare des messages aux organisateurs de roulages, chacun avec un lien fait de leurs propres dates, et les contrôle avant relecture. N'envoie jamais rien. Déclencher sur prospection, écrire aux organisateurs, préparer le lot du jour, lire les réponses.
---

# Prospection

Elle rend des brouillons prêts à relire. **C'est Julian qui envoie, toujours** (FR-84).

Le marché compte quelques dizaines d'organisateurs qui se connaissent. On ne cherche pas le volume :
chaque message apporte une page finie, faite avec leurs dates.

## Ce qui ne se fait jamais

- Envoyer un message, ou programmer son envoi.
- Écrire à un pilote. Un particulier doit avoir dit oui avant, et aucun ne l'a fait.
- Deviner une adresse. On n'emploie que celle que l'organisateur publie.
- Diffuser le lien d'un organisateur avant qu'il ait dit oui (FR-86).
- Mettre un contact, une réponse ou un brouillon dans ce dépôt : il est public (AD-27).

## Avant le premier lot

`reglages.json`, dans l'espace privé, doit être rempli. Modèle : `references/reglages.exemple.json`.
Le contrôle refuse tout tant que manquent le nom public, le domaine, l'expéditeur, le plafond du jour
ou la règle d'arrêt. Ces choix sont à Julian. Ne les remplis pas à sa place.

## L'espace privé

Demande à Julian où il vit : un dossier hors du dépôt, ou une base à lui. S'il a une base, lis-la et
recopie dans un dossier temporaire ce que le contrôle demande :

| Fichier | Contenu |
|---|---|
| `reglages.json` | qui écrit, domaine, plafonds, règle d'arrêt |
| `journal.csv` | `date;organisation;adresse;cle;genre;reponse;diffuse` |
| `opposition.txt` | une adresse ou un `@domaine` par ligne |
| `brouillons/*.md` | un message par fichier |

`genre` vaut `premier` ou `relance` ; `reponse` reste vide, ou vaut `interesse`, `question`, `refus` ;
`diffuse` vaut `oui` quand l'organisateur a donné son lien à ses pilotes.

## Préparer le lot du jour

1. **Choisir** au plus `plafond_du_jour` organisateurs, dans l'ordre de `references/cibles.md`. Écarter
   ceux du journal et de la liste d'opposition.
2. **Relever** sur le site de chacun : ses dates, ses prix, leur date de bascule, ses pages de
   réservation, son adresse de contact et la page où elle est publiée. Rien d'un annuaire : il sert à
   trouver des noms, pas à être recopié. Une date douteuse se laisse de côté.
3. **Fabriquer** son lien :

   ```bash
   npm run prospection:lien -- dates.csv --nom "Club Exemple" --cle club-exemple --site https://club-exemple.fr --domaine exemple.fr
   ```

4. **Ouvrir le lien** et comparer deux dates avec son site.
5. **Écrire** le brouillon depuis `references/messages.md`. Une phrase au moins ne vaut que pour lui.
6. **Contrôler** :

   ```bash
   npm run prospection:verifier -- ~/prospection
   ```

   Un brouillon refusé se corrige ou s'abandonne. Le contrôle ne se contourne pas.
7. **Rendre** à Julian : la liste, ce que le contrôle signale à relire, et chaque message prêt à
   copier. S'il le demande, les poser en brouillons dans sa messagerie. Jamais plus loin.

Le journal se remplit quand Julian dit « envoyé », pas avant.

## Lire les réponses

- **Oui, ou une question** : préparer la réponse depuis `references/messages.md`.
- **Une date fausse** : refaire le lien le jour même.
- **Non** : une phrase de remerciement, `refus` au journal, l'adresse dans `opposition.txt`. Définitif.
- **Rien après le délai de relance** : une seule relance, puis plus rien.

Chaque semaine, rendre quatre nombres : envoyés, réponses, organisateurs qui diffusent, saisons
gardées depuis leurs liens. Les provenances des comptes se lisent dans Supabase
(`auth.users.raw_user_meta_data -> 'provenance'`).

## La règle d'arrêt

Écrite avant le premier envoi : moins de deux organisateurs qui diffusent après quarante messages, on
arrête (brief 2027). Le contrôle bloque alors tout le lot. Ne propose pas de repousser le seuil.

## L'automatiser

Une tâche planifiée peut préparer le lot chaque matin de semaine, de décembre à mars. Elle s'arrête au
point 7. À ne créer que si Julian le demande, après un premier lot envoyé à la main.

Un exécutant extérieur (NanoCorp ou autre) : `references/nanocorp.md`.
