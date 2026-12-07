# 36c: Plats cuisinés

**What to build:** Quand je cuisine, je note ce que j'ai mis dans la marmite (en grammes pesés) et, si je peux, le
poids de la marmite cuite. La première fois que j'en mange, je pèse ma part : l'app la calcule d'après la marmite, et
ce Repas devient un Plat que je réutilise ensuite (×1, ×0,5, ×1,5). Je garde l'historique de ce que j'ai cuisiné.

**Blocked by:** 36a (confiance haute pour un Repas tiré d'un Plat cuisiné). 36b décide si la table FAO est dans la
consigne. Décisions : ticket 36.

**Status:** ready-for-agent

- [ ] « J'ai cuisiné » : nom, date, ingrédients avec quantités (grammes surtout ; louches et cuillères converties
      par l'IA), poids de la marmite cuite **facultatif**. Pas de nombre de parts.
- [ ] Bouton « Je l'ai cuisinée » sur chaque Recette du samedi : la même saisie, préremplie avec ses ingrédients.
- [ ] Ajout possible d'un plat cuisiné avant (date libre), pour l'historique.
- [ ] Onglet Saisie : section « Mes plats cuisinés », les récents en haut, l'historique complet ensuite.
- [ ] Première part : depuis un Plat cuisiné, je décris ma part (« 300 g de sauce ») et ce qui n'était pas dans la
      marmite (riz cuit à part, fruit) ; l'IA estime à partir de la composition de la marmite et de son poids cuit
      (sinon elle estime l'évaporation) ; confiance haute avec le poids cuit, moyenne sans.
- [ ] Ce premier Repas devient un Plat (« Mafé du 7/12 : ma part »), réutilisé avec le Coefficient de portion.
- [ ] Synchronisation et Export comprennent les Plats cuisinés ; terme ajouté au GLOSSARY (distinct de Plat et de
      Recette).
