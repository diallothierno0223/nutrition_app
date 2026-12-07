# 36b: Table FAO dans la consigne

**What to build:** L'IA s'appuie sur les valeurs officielles de la table FAO d'Afrique de l'Ouest (ticket 29) pour
estimer mes Repas, surtout l'huile et les AGS des sauces, si un banc d'essai montre que ça rend les estimations plus
justes.

**Blocked by:** None (can start immediately). Décisions : ticket 36. Demande la clé OpenRouter de l'utilisateur.

**Status:** done (banc d'essai et branchement le 7 décembre 2026, en ligne)

- [x] Banc d'essai (environ 0,70 $ au final, Terra seul, 2 répétitions) sur des plats calculés de la FAO en texte avec
      quantités : sauces grasses (feuilles de manioc, gombo, arachide…) et 2 plats peu gras. Variantes : consigne
      sans repère d'huile, avec le repère actuel, avec la table ; plus la réflexion « moyenne ». Métriques : écart
      moyen et biais signé des calories, lipides, AGS, sel ; grammes d'huile comptés ; coût, durée.
      Rapport ajouté à `docs/banc-d-essai-modeles.md`.
- [x] Décision rapportée à l'utilisateur : table pour chaque analyse, pour les Plats cuisinés seulement, ou pas du
      tout ; repère d'huile gardé ou retiré.
- [x] Si retenue : la table (ou sa partie utile) passe dans la consigne d'analyse, via un emplacement documenté ;
      la source FAO reste citée.
- [x] Déploiement de `analyser-repas` (7 décembre 2026).

## Résultat du banc d'essai (7 décembre 2026)

Rapport : `docs/banc-d-essai-modeles.md`, section « Table FAO dans la consigne ». Plats cuisinés simulés (ingrédients
pesés, marmite cuite, part de 300 g) : calories 13 → 5 %, lipides 14 → 4 % d'écart moyen avec la table ; 16/16 à
±20 % en calories. Décision : table dans la consigne de chaque analyse, repère d'huile gardé, effort « low ».
Branchée le 7 décembre 2026 : `tableDeReferenceEnTexte()` (noyau) ajoutée à la fin des consignes d'analyse par `_shared/ia.ts`, phrase dans `prompts/analyse-repas.txt`. Déployée le 7 décembre 2026 avec `analyser-repas`.
