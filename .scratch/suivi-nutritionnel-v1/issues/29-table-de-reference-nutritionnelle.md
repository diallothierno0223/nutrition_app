# 29: Table de référence nutritionnelle

**What to build:** L'IA s'appuie sur des valeurs officielles pour les aliments courants de mes repas au lieu de sa seule mémoire, ce qui rend les estimations plus fiables et plus régulières, sans coût de recherche.

**Blocked by:** 27 ; le branchement sur l'analyse attend la décision du ticket 36.

**Status:** done (décisions et mesure au ticket 36 : table jointe à la consigne, conversions et sucres par l'IA, banc d'essai 36b)

## Fait (07/12/2026)

- [x] Choisir les sources et vérifier leurs conditions de réutilisation : table FAO/INFOODS de l'Afrique de l'Ouest
      (WAFCT 2019, CC BY-NC-SA 3.0 IGO, citation obligatoire) et Ciqual (ANSES ; 2020 sous Licence Ouverte Etalab,
      2025 publiée le 19/11/2025, licence non vérifiée). Versions, dates, licences, citation, usage dans un dépôt
      public et trous : `docs/table-de-reference.md`.
- [x] Extraire les aliments courants depuis la WAFCT : `scripts/extraire-table-de-reference.ts` (lancé à la main,
      lit le classeur dézippé) produit `noyau/table-de-reference-donnees.ts` : 253 entrées (environ 150 aliments,
      souvent en cru et en cuit), code FAO, nom français, état, noms courants ; pour 100 g : calories, protéines,
      glucides, lipides, AGS, fibres, sel (sodium × 2,5) ; sucres et sucres libres à null (absents de la table).
- [x] Module du noyau `noyau/table-de-reference.ts` : `alimentsDeReference`, `alimentParCode`, `chercherAliments`
      (insensible aux accents et à la casse, noms courants compris), `valeursPour(code, grammes)`. Tests : unités,
      valeurs plausibles, calories cohérentes avec 4/4/9 à ±15 %, huile de palme, recherche, calcul.

## Reste à faire (après la décision du ticket 36)

- [x] Choisir comment l'analyse s'en sert :
  - **injecter la table dans la consigne** (environ 5 000 à 7 000 tokens même réduite à code, nom et 7 valeurs ;
    l'IA peut mal recopier), ou
  - **faire choisir un code par l'IA et calculer côté code** : l'IA rend Constituants + grammes + code de la table ;
    le noyau calcule avec `valeursPour`, l'estimation de l'IA reste pour les aliments hors table et pour les sucres.
- [x] Conversion des Équivalents en cuisine (louche, cuillère, boule) en grammes : sans elle, la table n'aide pas
      une description en mesures ménagères (NutriBench, `docs/fiabilite-des-estimations.md`).
- [x] Sucres : compléter par Ciqual 2025 (après lecture de sa licence) ou laisser l'IA les estimer.
- [x] Aliments absents à couvrir autrement : attiéké, poisson fumé, arachide grillée, couscous, jus de bissap.
- [x] Mesurer l'effet avec le banc d'essai (ticket 28) : écart avant et après, coût en tokens.
