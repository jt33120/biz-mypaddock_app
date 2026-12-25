# NanoCorp, ou un équivalent

Ce qu'on sait date du 25 décembre 2026. À relire dans leur interface avant de payer quoi que ce soit.

## Trois façons d'automatiser

| | A. Notre moteur (**retenu, le plus simple**) | B. Un essai NanoCorp | C. Un outil de séquences |
|---|---|---|---|
| Ce que c'est | cette compétence, et une tâche planifiée | des agents qui prospectent seuls, pilotés depuis Claude | lemlist, La Growth Machine, Instantly |
| Prix | rien de plus | [30 $ par mois pour 30 crédits](https://preuve.ai/blog/nanocorp-review) | [37 à 120 € par mois](https://lagrowthmachine.com/fr/lemlist-vs-instantly-vs-lgm/) |
| Force | chaque message porte une page finie ; relecture | trouve et écrit sans nous ; public qu'on n'atteint pas | des centaines de contacts par mois |
| Faiblesse | quelques messages par jour | contrôle faible sur ce qui part ; [0,9 % des entreprises créées ont gagné quelque chose](https://preuve.ai/blog/nanocorp-review) | notre marché n'a pas ce volume |
| Quand | tout de suite | après le premier lot de vingt, pour comparer | jamais, sauf autre marché |

Autres équivalents : [Cofounder](https://cofounder.co/pricing), plus cher et tourné vers les entreprises
existantes ; Polsia, à écarter, [a annoncé arrêter ce produit](https://www.nanocorp.so/blog/why-did-polsia-pivot)
(source concurrente).

## Le lien entre le produit et eux

Un exécutant extérieur ne reçoit que du public (AD-28) :

| Il reçoit | Il ne reçoit jamais |
|---|---|
| le mandat ci-dessous | le code, une clé, un accès au dépôt |
| l'adresse `/saison?de=nanocorp-…` | la base des pilotes, la messagerie de Julian |
| les règles de `regles.md` | un contact déjà écrit, le journal, la liste d'opposition |

L'import de dépôt GitHub qu'ils proposent est une copie, et leur propre documentation
[se contredit](https://docs.nanocorp.so/github-access) à son sujet. On n'en a pas besoin : le lien, c'est
une adresse et sa provenance.

**La mesure se fait chez nous.** Chaque compte garde sa première provenance. `nanocorp-…` contre
`club-…` : le même tableau dit lequel des deux sert.

## Brancher

1. Julian crée le compte et prend un mois, pas plus.
2. Dans Claude, réglages, connecteurs, ajouter un connecteur : `https://mcp.nanocorp.so`.
3. Outils annoncés par [leur documentation](https://docs.nanocorp.so/agents/mcp/tools) : envoyer un
   message, lire un tour, approuver un objectif, lire les crédits restants.
4. Lui donner le mandat, puis relire sa première proposition d'objectif **avant** de l'approuver.

## Le mandat à coller

```mandat
Mission : faire connaître une page gratuite à des pilotes moto qui roulent sur circuit, en France,
par des contenus publics. Tu ne vends rien.

La page : {{adresse_avec_provenance}}
Ce qu'elle fait : elle donne le coût d'une saison sur circuit en un écran, poste par poste, avec ses
sources. On corrige chaque ligne, on pose ses vraies dates, on envoie sa saison par un lien. Sans
compte, sans rien installer. Ce qu'on y écrit reste dans le téléphone.

Tu peux : écrire des articles et des publications, proposer la page à des sites et des forums qui
acceptent ce genre d'annonce, en disant qui la propose.

Tu ne peux pas :
- écrire à un particulier, par courriel, message privé ou téléphone ;
- écrire à un organisateur de roulages : c'est déjà fait ailleurs ;
- inventer un avis, un chiffre d'audience, un partenariat ou un utilisateur ;
- promettre un résultat, une économie, une sécurité ou un prix futur ;
- acheter de la publicité, un nom de domaine ou un fichier de contacts ;
- créer une autre page, un autre produit ou un paiement ;
- copier le calendrier d'un organisateur ou d'un annuaire.

Mots : on dit « roulage » ou « journée », jamais « trackday ». Le ton d'un pilote, pas d'une marque.

Budget : {{credits}} crédits en tout. Arrête-toi quand ils sont dépensés et rends la liste de ce que
tu as publié, avec les adresses.
```

Le nom public et le domaine doivent être tranchés avant : une publication ne se rappelle pas.

## Ce qui arrête l'essai

- Un message envoyé à un particulier ou à un organisateur : arrêt immédiat, accès retiré.
- Un mois écoulé, ou les crédits dépensés.
- À la lecture : moins de saisons gardées par euro que notre moteur, on ne renouvelle pas.

## Ce qui n'est pas su

- Comment ils gèrent un refus et l'information des destinataires. Rien trouvé dans leur
  documentation. D'où un mandat sans aucun courriel.
- Où sont gardées les données. À demander avant de coller autre chose que ce mandat.
