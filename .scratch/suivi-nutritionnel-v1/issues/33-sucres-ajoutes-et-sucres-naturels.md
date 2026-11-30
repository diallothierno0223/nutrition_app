# 33: Distinguer les sucres ajoutés des sucres naturels

**What to build:** La jauge de sucre ne m'alerte que pour ce qui compte vraiment : le sucre ajouté (sucre en poudre, sodas, sirops, gâteaux…). Les sucres naturellement présents dans les fruits, le lait ou les légumes restent visibles, mais ne déclenchent pas à eux seuls « sucre dépassé ». L'IA fait la différence quand elle analyse un Repas, et mon Objectif de sucre suit les recommandations pour chaque catégorie.

**Blocked by:** None (can start immediately), mais commence par une recherche (voir ci-dessous) avant toute décision.

**Status:** needs-triage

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

- [ ] Remplacer « sucres » par « sucres ajoutés », ou suivre les deux (sucres totaux sans alerte, sucres ajoutés avec plafond) ?
- [ ] L'IA indique pour chaque Constituant la part de sucres ajoutés (consignes `prompts/analyse-repas.txt` et schéma de réponse), et le noyau vérifie qu'elle ne dépasse pas les sucres totaux.
- [ ] L'estimation des Objectifs (`prompts/estimation-objectifs.txt`) propose un plafond de sucres ajoutés selon les recommandations retenues.
- [ ] Impact sur le reste : jauges et résumé du jour, notification du soir, Rendez-vous du samedi (Recettes), Plats enregistrés, Export (nouvelle colonne), GLOSSARY (définir les deux termes).
- [ ] Données déjà saisies : les Repas existants n'ont que des sucres totaux. Les réanalyser, ou les laisser sans « sucres ajoutés » ?
- [ ] Une nouvelle migration (jamais modifier une migration commitée).

## Critères d'acceptation (à préciser après le grill)

- [ ] Une petite cuillère de sucre, une banane et un verre de lait dans la même journée ne font pas passer la jauge de sucre au rouge si les sucres ajoutés restent sous leur plafond.
- [ ] Un soda ou un gâteau compte bien dans les sucres ajoutés.
- [ ] La fiche d'un Repas montre la part de sucres ajoutés de chaque Constituant.
