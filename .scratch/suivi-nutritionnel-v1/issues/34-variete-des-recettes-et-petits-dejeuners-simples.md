# 34: Variété des Recettes et petits-déjeuners simples

**What to build:** Le Rendez-vous du samedi me propose surtout des Recettes africaines, mais aussi de temps en temps
des plats d'ailleurs (pâtes, recettes européennes…), toujours adaptés au cholestérol. Les idées de petit-déjeuner
rapide sont vraiment simples : des aliments à assembler en quelques minutes, sans cuisson ni préparation (pas de
bouillie de mil à cuire, par exemple).

**Blocked by:** None (can start immediately). À faire après le ticket 33 si possible (les sucres ajoutés touchent aussi
les petits-déjeuners).

**Status:** needs-triage

## Constat (30/11/2026)

Toutes les Recettes générées étaient africaines. La consigne `prompts/rendez-vous-du-samedi.txt` demande en effet
des Recettes « de cuisine africaine », sans place pour autre chose. Les idées de petit-déjeuner rapide contenaient
des plats à cuisiner (bouillie de mil…), alors que la consigne ne dit pas qu'elles doivent être sans cuisson.

## Pistes à trancher (grill)

- [ ] Quelle proportion : par exemple « au moins les deux tiers des Recettes africaines », ou au plus une Recette
      non africaine par semaine ? Une proportion fixe dans la consigne, ou un réglage dans Réglages › Rendez-vous du
      samedi ?
- [ ] Quelles autres cuisines sont bienvenues (européenne, méditerranéenne, asiatique…) ?
- [ ] Petit-déjeuner rapide : « sans cuisson » strict, ou « moins de 5 minutes » (un œuf, du pain grillé) ? Exemples
      à donner dans la consigne (yaourt nature et fruit, pain complet, flocons d'avoine froids…).
- [ ] Le Petit-déjeuner nomade (préparé à l'avance) garde-t-il le droit d'être cuisiné ?
- [ ] Varier d'une semaine à l'autre : donner à l'IA les noms des Recettes des dernières semaines pour éviter les
      répétitions ?

## Critères d'acceptation (à préciser après le grill)

- [ ] Sur une génération, la majorité des Recettes « repas » sont africaines ; une Recette d'une autre cuisine peut
      apparaître.
- [ ] Aucune idée de petit-déjeuner rapide ne demande de cuisson ou de préparation au-delà de ce qui est retenu.
- [ ] Le test de la consigne (variables remplies) couvre les nouvelles phrases.
