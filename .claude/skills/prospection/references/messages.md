# Les messages

Un modèle est un départ. Ce qui est entre accolades se remplit, et une phrase au moins ne vaut que
pour celui qui la reçoit. Le contrôle refuse un blanc oublié.

## Premier message

```premier
---
a: {{adresse}}
organisation: {{organisation}}
cle: {{cle}}
site: {{site}}
source: {{page_contact}}
objet: Vos journées {{annee}} en un lien
---
Bonjour,

Je roule sur circuit et je construis un outil pour préparer sa saison. J'ai mis vos {{n}} dates
{{annee}} dans une page : vos pilotes cochent les leurs, voient ce que leur saison coûte, et réservent chez vous.

{{lien}}

{{phrase_pour_lui}}

C'est gratuit et sans compte. Je ne touche rien sur vos réservations. Les dates, les prix et votre
adresse viennent de votre site, relevés le {{releve}}. Je ne donne cette page à personne sans votre
accord.

Est-ce qu'elle vous servirait dans votre prochaine lettre aux pilotes ? Si une date est fausse,
dites-le-moi, je corrige.

Si ça ne vous intéresse pas, répondez « non » : je ne vous réécrirai pas.

{{expediteur}}
{{nom_public}} · {{adresse_expediteur}}
```

## La seule relance

```relance
---
a: {{adresse}}
organisation: {{organisation}}
cle: {{cle}}
site: {{site}}
source: {{page_contact}}
relance: oui
objet: La page de vos journées {{annee}}
---
Bonjour,

Je vous ai écrit le {{date_premier}} : j'ai rangé vos journées {{annee}} dans une page où vos pilotes
cochent les leurs. Je ne relance qu'une fois.

{{lien}}

Si quelque chose manque pour qu'elle vous serve, dites-le-moi en une ligne.

Sinon, répondez « non » : je ne vous réécrirai pas.

{{expediteur}}
{{nom_public}} · {{adresse_expediteur}}
```

## Quand il répond

| Il dit | On répond |
|---|---|
| « Combien ça coûte ? » | Rien aujourd'hui, et je ne touche rien sur vos réservations. |
| « Qui voit ce que cochent mes pilotes ? » | Personne. Ça reste dans leur téléphone, il n'y a pas de compte. |
| « Vous pouvez prendre les inscriptions ? » | Non. La réservation reste chez vous, la page y mène. |
| « Une date est fausse » | Merci, voici la page corrigée. *(le jour même)* |
| « Vous travaillez avec d'autres organisateurs ? » | La vérité, avec le nombre exact, et sans nommer personne. |
| « Non » | Merci de votre réponse. Je ne vous réécrirai pas. |

Une question qui revient deux fois est un défaut de la page ou du message. La noter pour Julian.

## Le ton

Un pilote qui écrit à quelqu'un qu'il respecte. Court, exact, sans superlatif, sans fausse urgence.
Ce qu'on ne sait pas, on le dit.
