# 36b: Table FAO dans la consigne

**What to build:** L'IA s'appuie sur les valeurs officielles de la table FAO d'Afrique de l'Ouest (ticket 29) pour
estimer mes Repas, surtout l'huile et les AGS des sauces, si un banc d'essai montre que ça rend les estimations plus
justes.

**Blocked by:** None (can start immediately). Décisions : ticket 36. Demande la clé OpenRouter de l'utilisateur.

**Status:** ready-for-agent

- [ ] Banc d'essai (environ 0,30 $, Terra seul, 2 répétitions) sur des plats calculés de la FAO en texte avec
      quantités : sauces grasses (feuilles de manioc, gombo, arachide…) et 2 plats peu gras. Variantes : consigne
      sans repère d'huile, avec le repère actuel, avec la table ; plus la réflexion « moyenne ». Métriques : écart
      moyen et biais signé des calories, lipides, AGS, sel ; grammes d'huile comptés ; coût, durée.
      Rapport ajouté à `docs/banc-d-essai-modeles.md`.
- [ ] Décision rapportée à l'utilisateur : table pour chaque analyse, pour les Plats cuisinés seulement, ou pas du
      tout ; repère d'huile gardé ou retiré.
- [ ] Si retenue : la table (ou sa partie utile) passe dans la consigne d'analyse, via un emplacement documenté ;
      la source FAO reste citée.
- [ ] Déploiement de `analyser-repas` (avec l'accord de l'utilisateur).
