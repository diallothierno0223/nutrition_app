# 34: Variété des Recettes et petits-déjeuners simples

**What to build:** Le Rendez-vous du samedi me propose surtout des Recettes africaines, mais aussi de temps en temps
des plats d'ailleurs (pâtes, recettes européennes…), toujours adaptés au cholestérol. Les idées de petit-déjeuner
rapide sont vraiment simples : des aliments à assembler en quelques minutes, sans cuisson ni préparation (pas de
bouillie de mil à cuire, par exemple).

**Blocked by:** None (can start immediately). À faire après le ticket 33 si possible (les sucres ajoutés touchent aussi
les petits-déjeuners).

**Status:** done (code fait le 7 décembre 2026, décisions par défaut à valider ; reste le déploiement de `generer-rendez-vous` en ligne)

## Constat (30/11/2026)

Toutes les Recettes générées étaient africaines. La consigne `prompts/rendez-vous-du-samedi.txt` demande en effet
des Recettes « de cuisine africaine », sans place pour autre chose. Les idées de petit-déjeuner rapide contenaient
des plats à cuisiner (bouillie de mil…), alors que la consigne ne dit pas qu'elles doivent être sans cuisson.

## Pistes à trancher (grill)

- [x] Quelle proportion : par exemple « au moins les deux tiers des Recettes africaines », ou au plus une Recette
      non africaine par semaine ? Une proportion fixe dans la consigne, ou un réglage dans Réglages › Rendez-vous du
      samedi ?
- [x] Quelles autres cuisines sont bienvenues (européenne, méditerranéenne, asiatique…) ?
- [x] Petit-déjeuner rapide : « sans cuisson » strict, ou « moins de 5 minutes » (un œuf, du pain grillé) ? Exemples
      à donner dans la consigne (yaourt nature et fruit, pain complet, flocons d'avoine froids…).
- [x] Le Petit-déjeuner nomade (préparé à l'avance) garde-t-il le droit d'être cuisiné ?
- [x] Varier d'une semaine à l'autre : donner à l'IA les noms des Recettes des dernières semaines pour éviter les
      répétitions ?

## Décisions (7/12/2026, par défaut, à valider par l'utilisateur)

- **Proportion** : au moins les deux tiers des Recettes « repas » sont africaines (ouest-africaines surtout).
  Proportion fixée dans la consigne, pas de réglage.
- **Autres cuisines** : européenne, méditerranéenne, asiatique…, pâtes comprises, toujours adaptées au cholestérol.
- **Petit-déjeuner rapide** : rien à cuire, des aliments prêts à manger assemblés en 5 minutes au plus. Exemples
  donnés à l'IA : yaourt nature et fruit ; pain complet et avocat, ou beurre de cacahuète sans sucre ; flocons
  d'avoine trempés la veille dans du lait ; fruit et poignée d'oléagineux. Pas de bouillie ni de plat à cuire.
- **Petit-déjeuner nomade** : peut être cuisiné à l'avance (c'est son principe).
- **Variété d'une semaine à l'autre** : déjà en place, rien de changé dans le code. Le noyau (`recettesInterdites`)
  donne à l'IA les Recettes des 3 dernières semaines, sauf celles marquées « à refaire », et refuse une réponse qui
  en repropose une. La consigne ajoute seulement « varie d'une semaine à l'autre ».
- **IA factice** : sa « Bouillie de mil » en petit-déjeuner rapide devient « Yaourt nature et banane ».

## Critères d'acceptation

- [x] Sur une génération, la majorité des Recettes « repas » sont africaines ; une Recette d'une autre cuisine peut
      apparaître.
- [x] Aucune idée de petit-déjeuner rapide ne demande de cuisson ou de préparation au-delà de ce qui est retenu.
- [x] Le test de la consigne (variables remplies) couvre les nouvelles phrases.

## Fait (7/12/2026)

- `prompts/rendez-vous-du-samedi.txt` : proportion africaine, autres cuisines, petits-déjeuners rapides sans
  cuisson, Petit-déjeuner nomade cuisiné à l'avance, variété.
- `supabase/functions/_shared/ia.test.ts` : tests de la consigne et de l'IA factice (exportée pour l'occasion).
- `tests/backend/rendez-vous.test.ts` : attente mise à jour (« Yaourt nature et banane ») ; ce test ne passe qu'une
  fois le serveur local de fonctions servant ce code.
- `GLOSSARY.md` : Petit-déjeuner nomade et idées de petit-déjeuner rapide précisés.
- Reste : déployer `generer-rendez-vous` en ligne (la consigne est lue au déploiement).
