# Banc d'essai des modèles d'analyse (ticket 28)

Mesuré le 30 novembre 2026 avec `scripts/banc-d-essai.ts` (lancé par `scripts/avec-cle-openrouter.ps1`, qui demande la clé
OpenRouter sans l'afficher). Même consigne que l'app (`prompts/analyse-repas.txt`), même schéma de réponse, effort de
réflexion « low », 4 000 tokens au plus. Réponses brutes : `donnees-de-test/banc-d-essai/` (non versionné).

**Limite de l'exercice :** 4 Repas par modèle, à la demande de l'utilisateur, pour une vue d'ensemble à petit prix
(0,16 $ pour tout le banc). Avec si peu de cas, un écart de quelques points entre deux modèles n'est pas significatif ;
seuls les écarts nets et les défauts communs comptent.

## Les 4 Repas

| Cas | Ce que reçoit l'IA | Vraies valeurs |
|---|---|---|
| Photo riz-poulet | Photo seule (Nutrition5k `dish_1561492204`, 334 g) | 488 kcal, P 37,2, G 49,1, L 15,7 |
| Photo poisson-aubergine | Photo seule (Nutrition5k `dish_1566417516`, 425 g) | 385 kcal, P 33,7, G 23,5, L 36,5 |
| Texte riz au poisson | Nom, ingrédients sans quantités, 350 g (FAO 01_158) | 550 kcal, L 19,6, AGS 3,2, sel 1,9 |
| Texte sauce feuilles de manioc | Nom, ingrédients sans quantités, 250 g (FAO 14_025, huile de palme rouge) | 660 kcal, L 59,3, AGS 28,5, sel 2,7 |

Les photos Nutrition5k n'ont ni AGS, ni fibres, ni sel ; les plats FAO n'ont pas de sucres. Sources : Nutrition5k
(Google Research, CC BY 4.0) ; Vincent, A. et al. 2020, *FAO/INFOODS Food Composition Table for Western Africa (2019)*
(valeurs pour 100 g × poids de la portion, sel = sodium × 2,5).

## Résultats

Écart absolu moyen par rapport aux vraies valeurs (calories sur 4 cas ; AGS, fibres et sel sur les 2 plats FAO).

| Modèle | Calories | Lipides | AGS | Sel | Glucides | Protéines | Durée moy. | Coût / analyse | 150 analyses / mois |
|---|---|---|---|---|---|---|---|---|---|
| openai/gpt-6.1-terra | **13 %** | 35 % | 46 % | 33 % | 25 % | 35 % | 17 s | 0,0055 $ | 0,82 $ |
| google/gemini-4-hydrogen | 16 % | 34 % | 41 % | **16 %** | 45 % | 30 % | 14 s | 0,0176 $ | 2,63 $ |
| anthropic/claude-haiku-5.5 | 22 % | 33 % | 38 % | 41 % | **23 %** | 24 % | 11 s | 0,0012 $ | 0,18 $ |
| openai/gpt-6-luna | 27 % | **19 %** | **29 %** | 36 % | 92 % | **21 %** | **9 s** | **0,0007 $** | **0,11 $** |
| anthropic/claude-sonnet-5.5 | 24 % | 39 % | 53 % | 28 % | 50 % | 34 % | 7 s | 0,0135 $ | 2,03 $ |
| deepseek/deepseek-v4.1-flash | échec 4/4 | | | | | | 19 s | 0,0025 $ | (inutilisable) |

Coûts réels rapportés par OpenRouter (champ `usage.cost`).

### Calories par cas (vraie valeur entre parenthèses)

| Modèle | Photo riz-poulet (488) | Photo poisson-aubergine (385) | Riz au poisson (550) | Sauce manioc (660) |
|---|---|---|---|---|
| gpt-6.1-terra | 521 (+7 %) | 390 (+1 %) | 531 (−3 %) | 389 (−41 %) |
| gemini-4-hydrogen | 479 (−2 %) | 450 (+17 %) | 501 (−9 %) | 422 (−36 %) |
| claude-haiku-5.5 | 610 (+25 %) | 505 (+31 %) | 570 (+4 %) | 483 (−27 %) |
| gpt-6-luna | 500 (+2 %) | 685 (+78 %) | 515 (−6 %) | 516 (−22 %) |
| claude-sonnet-5.5 | 524 (+7 %) | 555 (+44 %) | 589 (+7 %) | 427 (−35 %) |

## Ce qu'on en retient

1. **L'huile de palme des sauces africaines est sous-estimée par tous les modèles.** La recette FAO de la sauce de
   feuilles de manioc contient environ 56 g d'huile de palme pour une portion de 250 g ; les modèles en ont compté de
   15 g (Terra) à 32 g (Haiku). Résultat : AGS sous-estimés de 36 à 65 %, alors que ce sont eux qui comptent le plus
   pour le cholestérol. C'est un défaut de la consigne, pas d'un modèle : aucun n'a été meilleur que −27 % en calories
   sur ce plat. **Piste :** ajouter à `prompts/analyse-repas.txt` un repère sur les quantités d'huile habituelles des
   sauces ouest-africaines (huile de palme, arachide), et demander de les estimer généreusement quand la description ne
   précise rien.
2. **gpt-6.1-terra reste le meilleur premier choix** : le plus juste en calories (13 %), aucun cas aberrant hors la
   sauce manioc commune à tous, pour 0,82 $ par mois. Seul défaut : le plus lent (17 s en moyenne).
3. **claude-haiku-5.5 est un bon second** : 4,5 fois moins cher que Terra, rapide, le plus proche sur l'huile de palme
   (32 g), mais il surestime les photos (+25 à +31 %).
4. **gemini-4-hydrogen n'apporte rien pour son prix** : à peine moins juste que Terra, mais 3 fois plus cher (sa
   réflexion consomme 700 à 1 500 tokens même en effort « low »). Il voit du riz sur la photo poisson-aubergine
   (glucides +136 %).
5. **gpt-6-luna est le moins cher et le plus rapide**, le meilleur sur lipides et AGS, mais il a confondu le poisson
   avec du poulet pané et ajouté du riz et un œuf sur la photo poisson-aubergine (+78 % de calories). Trop risqué en
   premier choix ; possible en dernier secours.
6. **claude-sonnet-5.5 ne vaut pas son prix pour l'analyse** : pas plus juste que les autres, 2,5 fois le prix de Terra.
7. **deepseek-v4.1-flash est inutilisable** avec ces réglages : sa réflexion a pris les 4 000 tokens dans les 4 cas
   (réponse vide ou coupée), malgré l'effort « low ».

## Proposition pour les listes de modèles

- **Analyse :** `openai/gpt-6.1-terra`, puis `anthropic/claude-haiku-5.5`, puis `openai/gpt-6-luna` (au lieu de
  gemini-4-hydrogen en second). Le secours devient moins cher ; la qualité du premier choix ne change pas.
- **Rédaction** (Objectifs, Rendez-vous du samedi) : non mesurée ici. À juger sur un vrai Rendez-vous régénéré depuis
  le téléphone (variété et réalisme des Recettes), comme le prévoit le ticket.

À décider par l'utilisateur ; le changement se fait dans `MODELES_PAR_DEFAUT` (ou les secrets
`OPENROUTER_MODELES_ANALYSE` / `OPENROUTER_MODELES_REDACTION`), sans build.
