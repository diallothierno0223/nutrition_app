# Fiabilité des estimations nutritionnelles

Vérifié le 1er décembre 2026 (ticket 36) sur les textes d'origine : articles évalués par les pairs (Nutrients,
Current Developments in Nutrition, Am J Clin Nutr, Am J Epidemiol, JAMA, J Am Diet Assoc), actes CVPR, preprints arXiv
de groupes identifiés (Purdue, Imperial College, UC Santa Barbara, Universitas Mercatorum, Emory…), documentation
officielle (FAO 2018, guide FAO/INFOODS de la table ouest-africaine 2019, page INFOODS Afrique, USDA ARS et FoodData
Central, guide de la Commission européenne sur les tolérances, 21 CFR 101.9). Les textes intégraux ont été lus via
Europe PMC et arxiv.org ; les points qui n'ont pas pu l'être sont signalés « non vérifié ».

Rappel du constat (`docs/banc-d-essai-modeles.md`) : photo seule de −2 % à +78 % en calories ; huile de palme d'une
sauce de feuilles de manioc comptée 15 à 32 g au lieu d'environ 56 g, donc AGS sous-estimés de 36 à 65 %.

Mise en garde générale : chaque étude a ses plats, ses modèles et sa métrique (MAPE = écart absolu moyen en % de la
vraie valeur, plat par plat ; pMAE = écart absolu moyen rapporté à la moyenne des vraies valeurs). Les chiffres ne se
comparent pas d'une étude à l'autre, seulement à l'intérieur d'une même étude.

## 1. Précision des modèles selon l'entrée

### Photo seule, photo + texte, texte seul : l'étude la plus proche de l'app

[Rodríguez-Jiménez et al., *Nutrients* 2025;17(22):3613, doi:10.3390/nu17223613](https://doi.org/10.3390/nu17223613)
(texte intégral relu via Europe PMC, PMC12655113). ChatGPT-5 (interface web, août 2025), 195 plats (recettes
Allrecipes, jeu SNAPMe, plats faits maison pesés par des diététiciennes), quatre entrées pour chaque plat :

| Cas | Ce que reçoit le modèle | Calories MAPE | Protéines | Glucides | Lipides |
|---|---|---|---|---|---|
| 1 | Photo seule | 30,5 % | 42,6 % | 42,0 % | **52,9 %** |
| 2 | Photo + données non visibles (type et quantité de matière grasse, de sucrant, type de viande, laitage entier ou non) | 24,4 % | 40,3 % | 39,0 % | 43,2 % |
| 3 | Photo + liste des ingrédients **avec quantités** | **13,9 %** | 20,9 % | 23,5 % | 24,2 % |
| 4 | Liste des ingrédients avec quantités, **sans photo** | 18,1 % | 30,8 % | 28,5 % | 29,2 % |

(Tableaux 2 à 5, ligne « All sources ».) En valeur absolue, l'erreur sur les calories passe de 123 kcal (cas 1) à
92 kcal (cas 2) puis 53 kcal (cas 3), et remonte à 67 kcal sans la photo (cas 4). Sur les plats pesés par les
diététiciennes, le cas 3 descend à 6,9 % en calories. Sans photo, le modèle hésitait parfois entre ingrédient cru ou
cuit (section 3). Les lipides restent le nutriment le moins bien estimé dans les quatre cas.

### Photo seule : autres études

- **[Fridolfsson et al., *Curr Dev Nutr* 2025;9:107556, doi:10.1016/j.cdnut.2025.107556](https://doi.org/10.1016/j.cdnut.2025.107556)**
  (PMC12513282, Université de Göteborg). 52 photos standardisées (assiette de 24,3 cm, couverts posés à côté comme
  repère), 3 tailles de portion, GPT-4o, Claude 3.5 Sonnet, Gemini 1.5 Pro, septembre 2024. MAPE (tableau 1) :
  calories 35,8 % (GPT-4o et Claude), 64,2 % (Gemini) ; lipides 51,8 % (GPT-4o), 41,7 % (Claude), 89,6 % (Gemini).
  **Tous les modèles sous-estiment d'autant plus que la portion est grande** (pentes de −0,23 à −0,50) ; erreurs
  20 à 30 % plus faibles sur les petites portions. Exemple : un grand curry de lentilles de 480 g estimé à 255 g.
- **[O'Hara et al., *Nutrients* 2025;17(4):607, doi:10.3390/nu17040607](https://doi.org/10.3390/nu17040607)**
  (PMC11858203, RCSI Dublin). 114 photos de repas de l'enquête nationale irlandaise, ChatGPT-4. Identification des
  aliments correcte à 93 %, poids juste pour les petites portions (408 g réels, 431 g estimés), mais sous-estimé pour
  les moyennes (581 g → 426 g, soit −27 %, calcul de cette note) et les grandes (798 g → 530 g, −34 %). Écart > 10 %
  pour 13 nutriments sur 16, 11 sous-estimés.
- **[Coburn et al., arXiv:2507.07048 (2025)](https://arxiv.org/abs/2507.07048)** (Purdue, Curtin). Jeu ACETADA,
  repas réels pesés et vérifiés par une diététicienne (Australie). MAPE calories photo seule (tableau II) : GPT-4o
  24,5 %, GPT-4.1 23,3 %, Claude 3.7 Sonnet 23,9 %, Gemini 2.5 Pro 34,1 % ; lipides 37,7 à 54,0 %.
- **[Lo et al., arXiv:2312.08592 (2023)](https://arxiv.org/abs/2312.08592)** (Imperial College). Seule étude
  trouvée sur des plats **africains** (adultes d'origine ghanéenne et kényane, Londres, caméra portée). GPT-4V
  reconnaît 71,9 % des aliments sans indication d'origine, 87,5 % quand la consigne précise la cuisine ; sans cette
  indication il prend le banku pour du riz ou du pain. Erreur de portion 54,6 g contre 43,6 g pour des humains.
- **[Thames et al., Nutrition5k, CVPR 2021](https://openaccess.thecvf.com/content/CVPR2021/html/Thames_Nutrition5k_Towards_Automatic_Nutritional_Understanding_of_Generic_Food_CVPR_2021_paper.html)**
  ([arXiv:2103.03375](https://arxiv.org/abs/2103.03375), Google Research). Pas un LLM mais la référence du domaine :
  calories prédites à 9,5 % quand on connaît le poids, 26,1 % depuis une photo seule ; **la portion triple
  l'erreur** (§ 4.5). Des humains estimant les poids sur photo se trompent de 53 % (non-nutritionnistes) et 41 %
  (nutritionnistes) (§ 4.6).
- **[Romero-Tapiador et al., arXiv:2504.06925 (2025)](https://arxiv.org/abs/2504.06925)** (atelier CVPR 2025) : six
  modèles vision-langage reconnaissent mal les modes de cuisson et confondent les aliments qui se ressemblent (résumé
  seul relu).

### Texte seul

- **[Hua et al., NutriBench, ICLR 2025, arXiv:2407.12843](https://arxiv.org/abs/2407.12843)** (UC Santa Barbara).
  11 857 descriptions de repas tirées d'enquêtes réelles de 11 pays, dont le **Nigeria** et l'Éthiopie (base FAO/OMS
  GIFT). Critère : glucides à ±7,5 g. Meilleur résultat : GPT-4o avec raisonnement pas à pas, 66,8 % des repas dans
  la marge. Les GPT sont plus justes avec des **grammes** qu'avec des mesures ménagères (« une tasse de riz ») ; la
  plupart des autres modèles, l'inverse (§ 5.1). L'erreur monte avec le nombre d'aliments du repas (figure 5) et avec
  la quantité de glucides (§ 5.2). Écart d'erreur entre pays : 2,2 g (Nigeria) à 15,1 g (Sri Lanka), lié surtout à la
  quantité de glucides des repas.
- **[Riccio et al., arXiv:2611.25976 (2026)](https://arxiv.org/abs/2611.25976)** (Universitas Mercatorum). Sept
  modèles ouverts, 168 aliments FNDDS, poids donnés de 0,25 à 4 fois la portion habituelle. Tous **compressent** :
  ils surestiment les petites quantités (jusqu'à +47 à +130 %) et sous-estiment les grandes (−20 à −34 %). Faire
  calculer par le code « densité énergétique × poids » ramène l'erreur typique aux extrêmes de 1,47–2,43× à
  1,20–1,38×. Modèles ouverts seulement ; non testé sur GPT ou Claude.

### Erreurs typiques retrouvées partout

1. **Taille des portions** : c'est la première source d'erreur (Nutrition5k, Fridolfsson, O'Hara), avec une
   sous-estimation systématique des grandes portions. C'est cohérent avec la sauce de feuilles de manioc du banc.
2. **Matières grasses** : le nutriment le moins bien estimé dans toutes les études qui le séparent (Rodríguez-Jiménez :
   52,9 % photo seule ; Fridolfsson : 42 à 90 %).
3. **Ingrédients invisibles** (huile, beurre, sucre ajoutés en cuisine) : [Coburn et al., Open-KNEAD,
   arXiv:2607.12911 (2026)](https://arxiv.org/abs/2607.12911) mesure sur des plats chinois une sous-estimation de
   50 à 130 kcal par repas pour tous les modèles testés (§ 4.3).
4. **Confusions d'aliments** sur photo : falafel pris pour des boulettes de viande (+360 % de protéines), œufs
   brouillés pris pour des pâtes (+1 788 % de glucides) (Fridolfsson, Résultats) ; banku pris pour du riz (Lo).
5. **Plats mixtes et nombreux ingrédients** : erreur croissante avec le nombre d'aliments (NutriBench, figure 5).
6. **Cuisines non occidentales** : peu étudiées. Lo et al. est la seule étude trouvée sur des plats d'Afrique de
   l'Ouest (reconnaissance et portions, pas l'huile de palme ni les AGS). Nutrition5k reconnaît lui-même des plats
   « mostly western style » (section sur les limites du jeu de données). **Aucune étude trouvée** sur l'estimation des lipides ou des AGS des sauces
   ouest-africaines par un LLM.

## 2. Méthodes qui améliorent la précision

| Méthode | Gain mesuré | Source |
|---|---|---|
| Donner les **ingrédients avec quantités** (en plus de la photo) | Calories 30,5 % → 13,9 % ; lipides 52,9 % → 24,2 % (MAPE) | Rodríguez-Jiménez 2025, cas 1 → 3 |
| Préciser ce qui ne se voit pas (**type et quantité de matière grasse**, sucrant, viande) | Calories 30,5 % → 24,4 % ; lipides 52,9 % → 43,2 % | idem, cas 1 → 2 |
| **Garder la photo** quand on donne les quantités | Calories 18,1 % (texte seul) → 13,9 % (texte + photo) | idem, cas 4 → 3 |
| Connaître le **poids réel** du plat | Calories 26,1 % → 9,5 % (réseau entraîné, pas un LLM) | Nutrition5k § 4.3 |
| Faire calculer par le **code** densité × poids | Erreur typique aux portions extrêmes 1,47–2,43× → 1,20–1,38× | Riccio 2026 |
| **Raisonnement pas à pas** (chain of thought) | Glucides dans la marge ±7,5 g : 43,2 % → 47,5 % (moyenne de 12 modèles) ; surtout sur les repas à nombreux aliments | NutriBench, tableau 2 |
| **Recherche dans une table** (RAG, base USDA) | Mitigé : aide les Llama avec des grammes ; quasi rien pour GPT-4o-mini, et dégrade avec des mesures ménagères (la table est en g/100 g) | NutriBench § 5.1 |
| Décomposition + table + **« recette type »** des ajouts invisibles | Plats chinois : énergie MAE 155 → 139 kcal ; mais 110 → 210 kcal sur Nutrition5k (rien de caché) et dégradation sur l'Australie (table américaine mal adaptée) | Open-KNEAD, tableau 3 |
| Décomposition + table pour la **portion** | Mieux que l'estimation directe dans 12 cas sur 15 ; −30 % d'erreur de portion face à l'estimation directe de gpt-5.5 sur ACETADA | Open-KNEAD § 4.2 |
| Indiquer la **cuisine d'origine** | Reconnaissance 71,9 % → 87,5 % (plats ghanéens et kényans) | Lo 2023 |
| Contexte (lieu, heure, liste des aliments) | Modèles fermés : calories −1,5 à −6,3 points de MAPE | Coburn 2025, tableau II |
| **Référence d'échelle** (objets autour de l'assiette) | Portion : 52,9 g contre 57,2 g d'erreur (intervalles qui se recouvrent) | Lo 2023, tableau III |
| Donner les dimensions de l'assiette dans la consigne | « no clear benefit » lors de la mise au point de la consigne (non chiffré) | Fridolfsson, Méthodes |
| **Profondeur / volume** (capteur de profondeur) | Poids 29,5 % → 13,7 % ; calories 26,1 % → 16,5 % (réseau entraîné) | Nutrition5k, tableaux 3-4 |
| Correction guidée par l'utilisateur (questions proposées, choix de portions illustrées, texte ou voix) | Charge de travail 55,0 → 35,8 (Raw TLX), 21 % de temps en moins ; erreur d'énergie plus faible (analyse exploratoire, non chiffrée dans le résumé) | [Liu et al., arXiv:2610.41300 (2026)](https://arxiv.org/abs/2610.41300) |
| **Moyenne de plusieurs modèles** | **Aucune étude trouvée** | — |

Points à retenir :

- **Les quantités dites par l'utilisateur valent plus que tout le reste.** C'est le seul levier qui divise l'erreur
  par deux sur les calories et sur les lipides dans la même étude.
- **Une table de composition n'aide que si elle couvre la cuisine** : Open-KNEAD n'utilise sa table (FNDDS,
  américaine) que pour les cuisines bien couvertes et revient à l'estimation directe pour l'Australie (§ 3.5). Il
  constate aussi qu'un modèle récent seul « matches or surpasses » une chaîne de recherche dans une table pour
  l'énergie (résumé). Le gain d'une table tient surtout à la **portion**, à la **traçabilité** (aliment → code →
  nutriments) et aux nutriments que le modèle connaît mal.
- **La table doit parler la même unité que la description** (NutriBench § 5.1) : une table en g/100 g ne sert à
  rien si l'utilisateur écrit « 2 louches ». Il faut une conversion mesures ménagères → grammes.
- **Ajouter de l'huile « par défaut » est à double tranchant** : utile quand elle est vraiment là et invisible,
  nuisible sinon (Open-KNEAD : 110 → 210 kcal sur des plats sans ajout caché). Le repère ajouté à la consigne le
  30/11/2026 a ce risque sur les sauces peu grasses.
- **Raisonnement pas à pas** : gain modeste mais réel sur les repas complexes ; le banc utilise un effort de
  réflexion « low ».
- **Plusieurs angles, profondeur, réseaux entraînés** : gains nets, mais demandent un capteur ou un entraînement
  spécifique, et ne se transfèrent pas d'un jeu de photos à l'autre ([Lian, arXiv:2610.29025
  (2026)](https://arxiv.org/abs/2610.29025) : modèle entraîné sur Nutrition5k, pas meilleur qu'un modèle généraliste
  ailleurs). Hors de portée de l'app.

## 3. Comment font les diététiciens et les enquêtes

- **Rappel de 24 h en plusieurs passages (USDA AMPM)**, utilisé pour l'enquête américaine What We Eat in America
  ([page USDA ARS, modifiée le 12/08/2024](https://www.ars.usda.gov/northeast-area/beltsville-md-bhnrc/beltsville-human-nutrition-research-center/food-surveys-research-group/docs/ampm-features/)) :
  1. liste rapide ; 2. aliments oubliés (questions sondes) ; 3. heure et occasion ; 4. **cycle de détail** : pour
  chaque aliment, description, quantité et **ajouts** ; 5. dernière question. Les quantités sont estimées avec un
  livret de modèles d'aliments (*Food Model Booklet*). La page ne détaille pas les questions sur les graisses de
  cuisson (non vérifié).
- **GloboDiet (ex-EPIC-SOFT, CIRC)** : entretien standardisé (description, quantification, questions sondes,
  contrôles qualité). Les plats composés passent par un chemin « recette » : le logiciel propose d'abord une
  **recette standard**, gardée sauf si la personne déclare d'autres ingrédients ([Crispim et al., *Br J Nutr* 2014,
  doi:10.1017/S0007114513002766](https://doi.org/10.1017/S0007114513002766) ; description relue seulement dans un
  extrait de recherche). Une simulation montre que négliger les modifications de recette change très peu les apports
  moyens (−0,4 % pour les nutriments) ([*Br J Nutr* 2020, doi:10.1017/S0007114520000999](https://doi.org/10.1017/S0007114520000999),
  extrait seulement). Le détail des questions sur la graisse de cuisson dans GloboDiet n'a **pas** été vérifié.
- **FAO 2018**, [*Dietary assessment: a resource guide to method selection and application in low resource
  settings*](https://openknowledge.fao.org/3/i9940en/I9940EN.pdf), § 3.4-3.6, p. 63-65 :
  - aides visuelles avec des **aliments locaux** : atlas photographique, modèles d'aliments, emballages vides ;
  - **mesures ménagères** familières (tasses, verres, bols, assiettes, cuillères), **étalonnées** avant l'enquête ;
  - formation préalable des personnes interrogées ;
  - protocoles pour le **plat commun** : au Sénégal, des enquêteurs ont étalonné les poignées prises par une mère
    dans le plat familial (Dop et al. 1994, cité p. 63) ;
  - les sauces servies **sur** un plat cachent les aliments dessous ;
  - les nouvelles méthodes par image doivent être **validées** avant d'être adoptées dans un autre contexte ;
  - une table de composition locale à jour est nécessaire ; emprunter des valeurs (USDA, pays voisins) introduit des
    erreurs ; erreurs majeures citées : mauvaise estimation des portions, traitement des plats mixtes.
- **Kenya** : la FAO publie, à côté de la table de composition 2018, un recueil de **recettes standard**
  ([Kenya Food Recipes 2018](https://www.fao.org/3/I9056EN/i9056en.pdf)) : c'est la pratique des enquêtes pour les
  plats composés.
- **Table ouest-africaine** : 94 plats composés calculés à partir de recettes (environ 120 recettes recueillies,
  pesées et cuisinées, notamment au Burkina Faso), avec facteurs de rendement et de rétention (guide WAFCT 2019,
  § 6.4-6.5 et remerciements).

Transposable dans l'app :

1. **Recettes enregistrées** (comme GloboDiet et les recueils FAO) : on décrit une fois sa sauce avec les vraies
   quantités (huile en cuillères ou en louches, poids de la marmite), puis on ne donne plus que la part mangée.
2. **Questions sondes** (comme le « cycle de détail » de l'AMPM) : une ou deux questions quand l'information manque,
   en priorité l'huile (type, quantité) et la portion.
3. **Mesures ménagères étalonnées** : peser une fois sa louche, sa cuillère, son bol, son assiette ; l'app convertit
   ensuite en grammes.
4. **Repères visuels locaux** : photos de portions de référence de plats ouest-africains (non trouvé publié ; à
   constituer soi-même si besoin).

## 4. Quelle erreur est acceptable ?

### Méthodes humaines de référence

| Méthode | Erreur mesurée | Source |
|---|---|---|
| Rappel de 24 h USDA AMPM | Énergie sous-déclarée de **11 %** en moyenne (eau doublement marquée, 524 adultes) ; **< 3 %** chez les personnes de poids normal ; plus chez les personnes obèses | [Moshfegh et al., *Am J Clin Nutr* 2008;88:324, doi:10.1093/ajcn/88.2.324](https://doi.org/10.1093/ajcn/88.2.324) (résumé) |
| Rappel de 24 h (étude OPEN) | Énergie sous-déclarée de 12-14 % (hommes), 16-20 % (femmes) | [Subar et al., *Am J Epidemiol* 2003, doi:10.1093/aje/kwg092](https://doi.org/10.1093/aje/kwg092) (résumé) |
| Rappel de 24 h (5 études poolées) | Énergie sous-déclarée de **15 %** (un rappel) ; corrélation avec la vraie valeur **0,26** pour un rappel, 0,31 pour trois | [Freedman et al., *Am J Epidemiol* 2014, doi:10.1093/aje/kwu116](https://doi.org/10.1093/aje/kwu116) (résumé) |
| Sodium par rappel de 24 h | Sous-déclaré de 4 à 13 % ; corrélation 0,32 | [Freedman et al., *Am J Epidemiol* 2015, doi:10.1093/aje/kwu325](https://doi.org/10.1093/aje/kwu325) (résumé) |
| Auto-déclaration en général | Erreurs de 20 à 50 % sur l'énergie (eau doublement marquée), citées par Fridolfsson 2025 | Fridolfsson, Introduction (source secondaire) |
| Estimation visuelle humaine du poids | 41 % (nutritionnistes), 53 % (non-spécialistes) | Nutrition5k § 4.6 |

Ces chiffres sont des **moyennes de population** : l'erreur d'**un** repas ou d'**une** journée est bien plus grande
(corrélations de 0,26 à 0,32 entre déclaré et vrai). Une app personnelle juge des repas un par un, donc l'erreur par
repas est la bonne mesure.

### Étiquettes nutritionnelles

- **UE** ([guide de la Commission européenne, décembre 2012](https://food.ec.europa.eu/system/files/2016-10/labelling_nutrition-vitamins_minerals-guidance_tolerances_1212_en.pdf),
  tableau 1, incertitude de mesure comprise) :
  - lipides : ±1,5 g sous 10 g/100 g ; **±20 %** de 10 à 40 g/100 g ; ±8 g au-delà ;
  - glucides, sucres, protéines, fibres : ±2 g sous 10 g/100 g ; ±20 % de 10 à 40 g ; ±8 g au-delà ;
  - AGS : ±0,8 g sous 4 g/100 g ; **±20 %** au-delà ;
  - sel : ±0,375 g sous 1,25 g/100 g ; ±20 % au-delà ;
  - **aucune tolérance propre à l'énergie** dans ce tableau ;
  - pour les graisses, les sucres et le sel, la valeur déclarée ne doit pas être placée au bas de la fourchette
    (§ 2.3).
- **États-Unis** ([21 CFR 101.9 (g)(5)](https://www.law.cornell.edu/cfr/text/21/101.9), copie Cornell LII) :
  calories, sucres, lipides totaux, AGS, cholestérol et sodium ne doivent pas dépasser **120 %** de la valeur
  déclarée ; protéines, glucides, fibres (classe II) au moins **80 %**.
- **Écarts réels mesurés** : plats « allégés » de restaurant **+18 %** d'énergie en moyenne par rapport à l'affiché,
  plats surgelés **+8 %** ([Urban et al., *J Am Diet Assoc* 2010, doi:10.1016/j.jada.2009.10.003](https://doi.org/10.1016/j.jada.2009.10.003)) ;
  sur 269 plats de restaurant, écart moyen de 10 kcal seulement, mais **19 %** des plats dépassent l'affiché d'au
  moins 100 kcal ([Urban et al., *JAMA* 2011, doi:10.1001/jama.2011.993](https://doi.org/10.1001/jama.2011.993))
  (résumés relus).

### Ce que donnent les meilleurs LLM aujourd'hui (pour comparer)

- Photo seule : 23 à 36 % en calories, 38 à 54 % en lipides (Rodríguez-Jiménez, Fridolfsson, Coburn).
- Photo + ingrédients avec quantités : **13,9 %** en calories, **24,2 %** en lipides ; 6,9 % en calories sur des
  plats pesés par des diététiciennes (Rodríguez-Jiménez, cas 3).
- Aucune étude publiée ne donne d'erreur sur les **AGS** ou le **sel** estimés par un LLM, plat par plat ; O'Hara
  rapporte seulement l'écart entre médianes sur les 114 photos (AGS +31 %, sodium +19 %, tableau 1).

## 5. Tables de composition utilisables

| Table | Contenu | Format, accès | Licence | Lacunes pour l'app |
|---|---|---|---|---|
| **FAO/INFOODS Afrique de l'Ouest (WAFCT 2019)** ([guide](https://www.fao.org/3/ca7779b/CA7779B.PDF), [Excel](https://www.fao.org/fileadmin/user_upload/faoweb/2020/WAFCT_2019.xlsx)) | 1 028 aliments dont **94 plats composés** (sauces, ragoûts, riz au poisson…) ; nouveaux composants dont **AGS**, AGMI, AGPI, cholestérol ; sodium ; données africaines en priorité ; facteurs de rendement et de rétention (§ 6.4-6.5) | Excel, 12 feuilles ; téléchargement direct vérifié le 01/12/2026 (3 Mo) | **CC BY-NC-SA 3.0 IGO** : usage non commercial, citer la source, partage dans les mêmes conditions | **Pas de sucres** (voir `docs/sucres.md`) ; sel à recalculer (sodium × 2,5) ; plats calculés sur une recette type (une seule quantité d'huile par plat) ; certaines valeurs empruntées hors d'Afrique (cube de bouillon, épices) |
| **Ciqual (ANSES)** | Aliments consommés en France, dont sucres, AGS, sel | Excel et XML ; jeu « Table Ciqual 2020 » sur [data.gouv.fr](https://www.data.gouv.fr/) | **Licence Ouverte (Etalab)** d'après data.gouv.fr | Peu de plats africains ; ciqual.anses.fr en maintenance (503) le 01/12/2026 : nombre d'aliments et version 2025 **non vérifiés** |
| **USDA FoodData Central** ([guide de l'API](https://fdc.nal.usda.gov/api-guide)) | Foundation, SR Legacy, FNDDS (plats américains avec portions) | API REST (clé gratuite, 1 000 requêtes/h) et téléchargements | **Domaine public, CC0 1.0** | Cuisine américaine ; Open-KNEAD montre qu'une table mal adaptée à la cuisine **dégrade** l'estimation |
| **Kenya 2018** ([table](https://www.fao.org/3/I8897EN/i8897en.pdf), [recettes](https://www.fao.org/3/I9056EN/i9056en.pdf)) | Aliments et recettes d'Afrique de l'Est | PDF | non vérifiée | Peu de plats ouest-africains |
| **Nigeria Food Database 2019** ([nigeriafooddata.ui.edu.ng](http://nigeriafooddata.ui.edu.ng/)) | Base en ligne | En ligne | non vérifiée | Contenu non vérifié |
| **Mali, Sénégal** (page [INFOODS Afrique](https://www.fao.org/infoods/infoods/tables-and-databases/africa/en/)) | Mali 1998 (français), Sénégal 1961 et affiche ORANA | Pas de lien en ligne | — | Anciennes, inaccessibles |

La page INFOODS ne liste aucune table pour la Guinée, la Côte d'Ivoire, le Bénin ou le Burkina Faso (leurs données
sont reprises dans la WAFCT 2019).

Conséquence : **WAFCT 2019 pour les aliments et plats ouest-africains (AGS et sodium compris), Ciqual pour les
sucres et les aliments français**, comme le prévoit le ticket 29. La licence non commerciale de la WAFCT convient à
une app personnelle ; une diffusion commerciale demanderait l'accord de la FAO.

## Ce que cela implique pour l'app

Constat : les meilleures études placent l'erreur d'un LLM sur photo seule entre 25 et 35 % pour les calories et
entre 40 et 55 % pour les lipides, avec une sous-estimation des grandes portions. Avec les quantités décrites, on
descend vers 14 % (calories) et 24 % (lipides). Les AGS et le sel n'ont été mesurés par personne, et aucune étude
ne porte sur l'huile de palme des sauces. L'objectif du ticket (±15 %) est réaliste pour les calories **à condition
de connaître les quantités** ; il ne l'est pas sur photo seule.

### Options, classées par gain attendu puis par coût

| # | Option | Gain attendu (appui) | Coût de mise en œuvre |
|---|---|---|---|
| 1 | **Plats enregistrés avec recette pesée** : la première fois, saisir les ingrédients et quantités de la marmite (huile en c. à soupe ou louches, poisson en g, nombre de parts) ; ensuite, seulement la part mangée. Les nutriments de la recette sont calculés une fois (table WAFCT/Ciqual) et réutilisés. | **Le plus fort** : l'huile n'est plus devinée ; c'est le cas 3 de Rodríguez-Jiménez (13,9 % calories, 24,2 % lipides) ou mieux, et la pratique des enquêtes (recettes standard GloboDiet, recueils FAO). | Moyen : écran recette, conversion des parts, s'appuie sur les Plats enregistrés et le ticket 29. |
| 2 | **Questions de précision ciblées** quand l'information manque : huile (type, nombre de cuillères ou louches), taille de la portion (choix entre 3 photos ou mesures ménagères). | Fort sur les lipides : cas 1 → 2 de Rodríguez-Jiménez (lipides 52,9 → 43,2 %), cas 3 si la quantité est donnée ; questions sondes de l'AMPM ; correction guidée de Liu 2026. | Faible à moyen : la relance avec précision existe déjà ; il faut que l'IA signale ce qui manque et que l'app pose la question. |
| 3 | **Calcul des nutriments par le code** : l'IA ne rend que Constituants + grammes (+ code d'aliment de la table) ; le noyau métier multiplie par les valeurs pour 100 g. | Moyen : supprime la « compression » des quantités (Riccio 2026), rend le calcul traçable et régulier ; utile seulement si la table couvre l'aliment (Open-KNEAD). | Moyen : ticket 29 (table d'environ 150 aliments) + correspondance aliment → code ; repli sur l'estimation de l'IA hors table. |
| 4 | **Mesures ménagères étalonnées** : l'utilisateur pèse une fois sa louche, sa cuillère, son bol ; l'app convertit. | Moyen : la table et les GPT sont plus justes avec des grammes (NutriBench § 5.1) ; FAO 2018 recommande l'étalonnage. | Faible : quelques Réglages. |
| 5 | **Garder la photo avec le texte** (ne pas la remplacer). | Faible à moyen : 18,1 → 13,9 % en calories (cas 4 → 3). | Nul : déjà possible. |
| 6 | **Repère d'huile et nom de la cuisine dans la consigne** (déjà fait le 30/11/2026). | Incertain : utile si l'huile est réellement là, nuisible sinon (Open-KNEAD) ; à mesurer. Préciser la cuisine aide la reconnaissance (Lo). | Nul. |
| 7 | **Raisonnement plus poussé** (effort « medium »). | Faible : +4 points sur NutriBench, surtout sur les repas à nombreux aliments. | Faible en code ; plus de tokens et de latence. |
| 8 | **Indice de confiance** affiché (élevé si recette pesée ou quantités données, bas si photo seule). | Pas de gain de précision, mais l'utilisateur sait quand se fier au chiffre. | Faible. |
| 9 | **Référence d'échelle** sur la photo (assiette de diamètre connu, couverts). | Faible : 52,9 g contre 57,2 g (Lo), pas de bénéfice net en consigne (Fridolfsson). | Faible. |
| 10 | **Deux modèles et moyenne** (ou un qui reconnaît, l'autre qui calcule). | Inconnu : aucune étude trouvée. | Double le coût et la latence. |
| 11 | Plusieurs angles, profondeur, modèle entraîné. | Fort en laboratoire, mais capteur ou entraînement nécessaires, mauvais transfert (Lian 2026). | Élevé : hors de portée. |

### Protocole proposé pour les prochains bancs d'essai

- **Plats** : 10 à 12 Repas, dont au moins 6 ouest-africains riches en huile (sauce feuilles de manioc, sauce gombo,
  mafé, sauce graine, riz au gras, poisson braisé), 2 à 3 plats peu gras (pour vérifier que le repère d'huile ne
  surestime pas), 2 plats français. Vraies valeurs : **plats cuisinés et pesés par l'utilisateur** (ingrédients
  crus pesés, poids de la marmite cuite, poids de la part), nutriments calculés avec WAFCT 2019 et Ciqual. Les plats
  FAO calculés et les photos Nutrition5k restent utiles mais n'ont ni photo (FAO) ni AGS ni sel (Nutrition5k).
- **Entrées comparées, pour chaque plat** :
  1. photo seule ;
  2. photo + note courte (nom du plat) ;
  3. photo + réponse aux questions de précision (type et quantité d'huile, portion) ;
  4. texte avec quantités, sans photo ;
  5. photo + texte avec quantités ;
  6. (si le ticket 29 avance) IA → Constituants en grammes, nutriments calculés par la table.
- **Modèles** : le premier choix et le premier secours (Terra, Haiku), **3 répétitions** par entrée pour mesurer la
  variabilité d'une même demande.
- **Métriques**, par nutriment (calories, lipides, **AGS**, **sel**, puis glucides et protéines) :
  - écart absolu moyen en % (MAPE) et médiane ;
  - **biais signé moyen** (sous- ou surestimation systématique, comme les grandes portions) ;
  - part des Repas **à ±20 %** (tolérance des étiquettes UE pour lipides, AGS et sel) et à ±15 % ;
  - dispersion entre les 3 répétitions ;
  - grammes d'huile comptés contre grammes réels ;
  - coût et durée.
- **Lecture** : avec 10 à 12 plats, comparer les entrées **sur les mêmes plats** (écarts appariés) ; un écart de
  quelques points reste non significatif. À titre d'ordre de grandeur, Fridolfsson calcule que 52 observations
  appariées détectent un écart d'environ 15 % entre deux méthodes.

### Objectif chiffré proposé (à trancher)

Fondé sur les tolérances d'étiquetage (±20 % pour lipides, AGS et sel au-delà des petites quantités, UE ; 120 % aux
États-Unis) et sur le meilleur résultat publié (13,9 % en calories avec quantités) :

- **Repas décrit avec quantités, ou Plat enregistré** : calories ±15 % (MAPE), lipides et AGS ±20 %, sel ±25 % ;
  au moins 80 % des Repas à ±20 % en calories ; biais signé des AGS entre −10 % et +10 % (ne pas sous-estimer
  systématiquement).
- **Photo seule** : pas d'objectif de précision ; l'app affiche une confiance basse et propose les questions de
  précision. Viser au moins de ne plus avoir d'écart > 50 % en calories.

Variante plus stricte : ±10 % en calories pour les Plats enregistrés (le cas 3 descend à 6,9 % sur des plats pesés
par des diététiciennes). Variante plus souple : ±20 % partout, proche de l'erreur moyenne des rappels de 24 h
(11 à 15 % de sous-déclaration d'énergie en moyenne) et de la tolérance des étiquettes.

## Points non vérifiés

- **Aucune étude** n'a été trouvée sur l'estimation des AGS, du sel ou de l'huile de palme par un LLM, ni sur les
  lipides des plats ouest-africains ; Lo et al. 2023 ne mesure que reconnaissance et portions (plats ghanéens et
  kényans).
- **Moyenne de plusieurs modèles** : aucune étude trouvée.
- Romero-Tapiador 2025 (arXiv:2504.06925) : résumé seul.
- Coburn 2025 (ACETADA) : chiffres lus dans le tableau II ; les modèles fermés y sont interrogés à température 0,1,
  pas dans les conditions de l'app.
- Riccio 2026 et Lian 2026 : preprints récents non évalués par les pairs ; Riccio ne teste que des modèles ouverts.
  Open-KNEAD, NutriBench (ICLR 2025 mis à part), Liu 2026 : preprints. Le gain d'énergie de la correction guidée
  (Liu 2026) n'est pas chiffré dans le résumé ; le texte n'a été que survolé.
- GloboDiet : description de la recette standard et simulation 2020 relues seulement dans des extraits de recherche ;
  questions sur la graisse de cuisson non vérifiées. AMPM : contenu des « ajouts » du cycle de détail non précisé sur
  la page USDA.
- Moshfegh 2008, Subar 2003, Freedman 2014/2015, Urban 2010/2011 : résumés seulement (Europe PMC).
- L'erreur de 20 à 50 % des auto-déclarations est citée par Fridolfsson, source primaire non relue.
- Ciqual : site en maintenance (503) le 01/12/2026 ; licence lue sur data.gouv.fr (« fr-lo ») pour la version 2020 ;
  version 2025, nombre d'aliments et composants non vérifiés.
- Licences des tables du Kenya et du Nigeria non vérifiées ; contenu de la base nigériane non consulté.
- Aucune source primaire trouvée sur l'écart entre valeurs **calculées** par recette et valeurs **analysées** en
  laboratoire pour les plats composés ; c'est pourtant la limite de toute « vraie valeur » tirée d'une table.
- Aucun atlas photographique publié de portions de plats ouest-africains n'a été trouvé (non recherché en profondeur).
