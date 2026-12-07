# 37: Plat cuisiné dicté en langage naturel

**What to build:** Pour enregistrer une marmite, je n'ai plus à taper chaque ingrédient sur sa ligne. Je dicte (micro du
clavier) ou j'écris en une phrase ce que j'ai cuisiné : « J'ai fait un mafé avec 4 cuisses de poulet, 3 courgettes,
200 g de pâte d'arachide, 2 louches d'huile… la marmite cuite pèse 2,3 kg ». Un bouton fait lire le texte par l'IA, qui
remplit le formulaire de « J'ai cuisiné » : nom du plat, une ligne par ingrédient avec sa quantité, poids de la marmite
cuite s'il est dit. Je vérifie, je corrige si besoin, j'enregistre. Objectif : le moins de friction possible, pour que
l'app tienne dans mon quotidien.

**Blocked by:** 36c (Plats cuisinés, fait).

**Status:** ready-for-agent

## Décisions (7 décembre 2026, demande de l'utilisateur)

- En haut de l'écran « J'ai cuisiné » : un grand champ de texte libre (« Décris ta marmite ») et un bouton « Remplir
  avec l'IA ». La dictée passe par le micro du clavier Android : aucun module natif.
- L'IA ne fait que **lire** le texte : elle rend le nom du plat (si dit), les ingrédients avec leur quantité telle que
  dite (« 4 cuisses », « 200 g », « 2 louches » : pas de conversion ni de nutriments à cette étape) et le poids de la
  marmite cuite en grammes (si dit). Les nutriments restent calculés à l'analyse d'une part (ticket 36c).
- Le formulaire est rempli, pas enregistré : on relit puis on enregistre (un geste de plus, mais pas d'erreur
  silencieuse). Les champs déjà remplis à la main sont remplacés seulement après confirmation.
- Le texte dicté est gardé avec le Plat cuisiné (utile à l'IA lors de l'analyse d'une part, et pour relire plus tard).
- Même liste de modèles que l'analyse des Repas (choix du ticket 35), consigne dans `prompts/`, réponse au format
  imposé vérifiée par le noyau métier ; IA factice pour les tests.
- Demande le réseau (comme l'enregistrement d'un Plat cuisiné).

## Critères

- [ ] Champ « Décris ta marmite » et bouton « Remplir avec l'IA » sur l'écran « J'ai cuisiné » (création et
      modification, et depuis « Je l'ai cuisinée » d'une Recette).
- [ ] Une Edge Function lit le texte et rend { nom, ingredients [{ nom, quantite }], poids_cuit_g } ; consigne dans
      `prompts/`, validée par le noyau ; erreurs lisibles (« l'IA n'a reconnu aucun ingrédient… »).
- [ ] Le texte dicté est enregistré avec le Plat cuisiné et transmis à l'IA lors de l'analyse d'une part.
- [ ] Tests : noyau (lecture de la réponse), fonctions (consigne, IA factice), backend (appel de la fonction).
- [ ] Mise en ligne : migration (si colonne), déploiement de la nouvelle fonction et d'`analyser-repas`, mise à jour sans
      build.
