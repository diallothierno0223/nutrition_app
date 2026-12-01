# 33: Distinguer les sucres ajoutés des sucres naturels

**What to build:** La jauge de sucre ne m'alerte que pour ce qui compte vraiment : le sucre ajouté (sucre en poudre, sodas, sirops, gâteaux…). Les sucres naturellement présents dans les fruits, le lait ou les légumes restent visibles, mais ne déclenchent pas à eux seuls « sucre dépassé ». L'IA fait la différence quand elle analyse un Repas, et mon Objectif de sucre suit les recommandations pour chaque catégorie.

**Blocked by:** None (can start immediately), mais commence par une recherche (voir ci-dessous) avant toute décision.

**Status:** done (branche à fusionner ; migration et fonctions à mettre en ligne, build de l'app)

## Constat (29/11/2026)

Repas du jour : une petite cuillère de sucre dans un café, une banane, du lait, une salade et du pain complet. La jauge a affiché « sucre dépassé » : 47,5 g pour un plafond de 45 g. Pourtant, seuls 5 g viennent du sucre ajouté (la cuillère). Le reste vient de la banane (14,7 g), du lait (14,4 g), des tomates, du concombre, de l'oignon et du pain.

Aujourd'hui, le nutriment « sucres » additionne tous les sucres, et l'Objectif de sucre est un plafond unique. Un fruit ou un verre de lait suffit donc à faire passer la jauge au rouge, ce qui n'a pas de sens nutritionnel et décourage de manger des fruits.

## À rechercher d'abord (fait le 30/11/2026 : voir `docs/sucres.md`)

- [x] Ce que distinguent les recommandations : sucres ajoutés, « sucres libres » (OMS, qui y inclut miel, sirops et jus de fruits) et sucres naturellement présents dans les fruits entiers, le lait et les légumes.
- [x] Les limites journalières recommandées pour chaque catégorie (OMS, ANSES, EFSA…), et si les sucres naturels ont une limite.
- [x] Le cas particulier de l'hypercholestérolémie génétique : les recommandations sur les sucres sont-elles différentes (triglycérides, poids) ?
- [x] Ce que donnent les tables de composition (table FAO ouest-africaine du ticket 29, Ciqual) : ont-elles une colonne « sucres ajoutés », ou seulement « sucres totaux » ?

## Décisions (grill du 30/11/2026)

- **Catégorie surveillée : les sucres libres, définition OMS.** Sucre ajouté, miel, sirops, jus de fruits (même
  100 %), smoothies et concentrés comptent ; les sucres des fruits et légumes entiers et du lait nature non.
- **Plafond : sucres libres < 10 % de l'énergie (OMS)**, calculé depuis l'Objectif de calories. Une Règle du médecin
  prime (par exemple triglycérides élevés → plus strict).
- **Sucres totaux affichés en information**, sans jamais déclencher d'alerte.
- **Glucides : suivis comme aujourd'hui** (plage ±10 %), en attendant la recherche complémentaire ci-dessous.
- **Pas d'alerte ANSES sur 100 g de sucres totaux.**
- **Données déjà saisies : aucune reprise.** La base sera purgée (tout sauf le compte) avant l'usage réel.
- **Recherche complémentaire demandée** (`docs/sucres.md`) : amidon vs sucres dans les glucides et quelle limite pour
  chacun ; ce qu'il faut limiter exactement pour les triglycérides (sucres libres, fructose, glucides totaux…).

## Pistes à trancher après la recherche (grill)

- [x] Suivre les deux : **sucres totaux** (`sucres`) sans Objectif ni alerte, **sucres libres** (`sucres_libres`, OMS)
  avec plafond. Le noyau distingue `NUTRIMENTS` (9, affichés) et `NUTRIMENTS_AVEC_OBJECTIF` (8, sans les sucres totaux).
- [x] L'IA donne `sucres_libres` pour chaque Constituant et chaque ingrédient de Recette (schémas JSON, règles de
  classement dans `prompts/analyse-repas.txt`). Lecture défensive : des sucres libres absents ou négatifs sont refusés ;
  au-delà des sucres totaux, ils sont **ramenés** aux sucres totaux (comme le Commentaire ramené à 10 lignes) plutôt
  que de refuser toute l'analyse pour un arrondi. La base l'impose aussi (`check sucres_libres <= sucres`).
- [x] L'estimation des Objectifs propose le plafond de sucres libres à 10 % de ses calories (OMS), justifié ; une Règle
  du médecin prime. L'onglet Objectifs affiche le repère OMS (`plafondDeSucresLibres`, arrondi au gramme inférieur).
- [x] Impacts : jauges (sucres totaux sans barre, avec une courte explication), résumé du jour, notification du soir
  (seuls les sucres libres), Moyenne et Semaine (sucres totaux sans couleur d'alerte), Rendez-vous du samedi
  (ingrédients avec sucres libres, Bilan centré sur les sucres libres), Plats, Export (colonne `sucres_libres`,
  automatique par `select *`), GLOSSARY (Sucres libres, Sucres totaux), fiche du Repas (« dont libres »).
- [x] Données déjà saisies : aucune reprise (0 g de sucres libres), la base sera purgée.
- [x] Nouvelle migration `20261201090000_sucres_libres.sql` ; l'Objectif `objectifs_journaliers.sucres` est supprimé.

## Critères d'acceptation

- [x] Une petite cuillère de sucre, une banane et un verre de lait dans la même journée ne font pas passer la jauge de
  sucre au rouge si les sucres libres restent sous leur plafond (test du noyau `resumeDuJour`).
- [x] Un soda ou un gâteau compte bien dans les sucres libres (consignes d'analyse ; alerte testée dans le noyau).
- [x] La fiche d'un Repas montre la part de sucres libres de chaque Constituant (« dont libres »).
- [x] Les sucres totaux restent visibles mais ne déclenchent jamais d'alerte (jauges, résumé, notification du soir).
