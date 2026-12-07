# Table de référence nutritionnelle (ticket 29)

Valeurs officielles pour 100 g des aliments courants de mes repas, versionnées dans le noyau métier
(`noyau/table-de-reference.ts`, données générées dans `noyau/table-de-reference-donnees.ts`). Vérifié le 07/12/2026.
Pourquoi une table et comment s'en servir : `docs/fiabilite-des-estimations.md` (§ 2, 3 et 5).

## Sources

### Table FAO/INFOODS de l'Afrique de l'Ouest (WAFCT 2019) : source utilisée

- **Référence** : *FAO/INFOODS Food Composition Table for Western Africa (2019) User Guide & Condensed Food
  Composition Table*, FAO, Rome, 2020, ISBN 978-92-5-132223-9 (notice AGRIS). Remplace la table de 2012.
- **Fichier** : `WAFCT_2019.xlsx` (Excel, 12 feuilles, 3 Mo), lien direct
  <https://www.fao.org/fileadmin/user_upload/faoweb/2020/WAFCT_2019.xlsx>, page
  <https://www.fao.org/infoods/infoods/tables-and-databases/faoinfoods-databases>. Téléchargé le 28/11/2026, gardé dans
  `donnees-de-test/fao/` (non versionné).
- **Feuille lue** : « 03 NV_sum_39 (per 100g EP) » : 39 composants pour 100 g de partie comestible, sans statistiques.
- **Citation obligatoire** (feuille « 01 Introduction ») : Vincent, A., Grande, F., Compaoré, E., Amponsah Annor, G.,
  Addy, P.A., Aburime, L.C., Ahmed, D., Bih Loh, A.M., Dahdouh Cabia, S., Deflache, N., Dembélé, F.M., Dieudonné, B.,
  Edwige, O.B., Ene-Obong, H.N., Fanou Fogny, N., Ferreira, M., Omaghomi Jemide, J., Kouebou, P.C., Muller, C., Nájera
  Espinosa, S., Ouattara, F., Rittenschober, D., Schönfeldt, H., Stadlmayr, B., van Deventer, M., Razikou Yiagnigni, A.
  & Charrondière, U.R. 2020. *FAO/INFOODS Food Composition Table for Western Africa (2019) User Guide & Condensed Food
  Composition Table*. Rome, FAO.

### Licence de la WAFCT 2019

- **Le guide (PDF)** paraît sous **CC BY-NC-SA 3.0 IGO** (licence des publications FAO de juin 2018 à décembre 2024,
  maintenue pour elles par la politique d'accès ouvert révisée du 23/12/2024). Lu dans la page de droits d'une copie du
  guide et dans `docs/fiabilite-des-estimations.md` ; le site de la FAO (openknowledge.fao.org) refuse les accès
  automatiques (403), **page de droits non relue à la source le 07/12/2026**.
- **Le classeur Excel** porte la mention générale de la FAO (feuille « 01 Introduction », identique aux
  [conditions d'utilisation](https://www.fao.org/contact-us/terms/en/) du site) : copie et usage permis « for private
  study, research and teaching purposes, or for use in non-commercial products or services », à condition de
  reconnaître la FAO comme source et titulaire des droits et de ne pas laisser entendre qu'elle approuve le produit ;
  les droits de **traduction et d'adaptation**, de revente et d'usage commercial se demandent à la FAO
  (copyright@fao.org).
- **Conséquences pour l'app** :
  - usage personnel, non commercial : **permis**, avec la citation ci-dessus (elle figure en tête du fichier de
    données et dans `SOURCE_DE_LA_TABLE`) ;
  - dépôt GitHub **public** : l'extrait (253 lignes, valeurs inchangées, noms français de la table) est une
    redistribution d'une partie de la table. Sous CC BY-NC-SA 3.0 IGO, c'est permis (non commercial, citation, même
    licence pour l'extrait, mention que l'extrait n'est ni fait ni approuvé par la FAO) : le fichier de données le
    dit. Sous la mention du classeur, une « adaptation » demanderait l'accord de la FAO ; un extrait sans
    modification des valeurs en est proche sans l'être clairement. **Prudence** : garder l'extrait sous
    CC BY-NC-SA 3.0 IGO, ne jamais en faire un usage commercial, et passer le dépôt en privé ou écrire à la FAO si
    l'app devait être diffusée.

### Ciqual (ANSES) : pas encore utilisée

- **Ciqual 2025** : « Table de composition nutritionnelle des aliments Ciqual 2025 », Du Chaffaut L., Oseredczuk M.,
  Gauvreau-Béziat J. (ANSES), Recherche Data Gouv, publiée le 19/11/2025, DOI
  [10.57745/RDMHWY](https://doi.org/10.57745/RDMHWY) (métadonnées DataCite lues le 07/12/2026). Elle « annule et
  remplace » la version 2020 de data.gouv.fr. Selon l'ANSES, 3 484 aliments, en accès libre (open data).
- **Licence** : la version **2020** est sous **Licence Ouverte / Open Licence (Etalab)** (page data.gouv.fr, lue le
  07/12/2026 : réutilisation libre, y compris commerciale, avec mention de la source et de la date). Pour la version
  **2025**, les métadonnées DataCite ne donnent aucune licence, et la page de l'entrepôt et ciqual.anses.fr refusent
  les accès automatiques : **licence 2025 non vérifiée** (probablement Etalab 2.0, à lire sur la page du jeu de
  données avant tout usage).
- Intérêt : elle donne les **sucres**, les AGS et le sel pour les aliments vendus en France (produits laitiers,
  pain, biscuits, sodas, confitures…). Elle compléterait la WAFCT pour les sucres totaux (pas pour les sucres libres).

## Ce que contient l'extrait

- **253 entrées** (environ 150 aliments, la plupart en cru et en cuit) : céréales et farines (riz, fonio, maïs, mil,
  sorgho, blé, tô, ogi, kenkey, pâtes, Indomie), tubercules et plantain (manioc, gari, foufou, igname, foutou, plantain,
  alloco, patate douce, macabo, taro), légumineuses (niébé, akara, pois bambara, lentilles, soja, soumbala), arachide et
  pâte d'arachide, graines (égousi, sésame, cajou, coco), légumes feuilles (manioc, baobab, corète, oseille, ndolé,
  amarante, moringa…), gombo frais et séché, légumes courants, fruits, viandes (bœuf, poulet, pintade, mouton, chèvre,
  abats, kilishi), œufs, poissons frais (tilapia, maquereau, sardinelle, chinchard, silure, capitaine, mérou, thon…),
  poisson et crevettes séchés, laits et yaourts, 16 huiles et graisses (palme rouge et raffinée, palmiste, arachide,
  soja, karité, beurre…), boissons, condiments (bouillon-cube, sel, sucre, miel) et 8 plats composés (mafé, sauce
  gombo, sauce graine, sauce feuilles de manioc, yassa, kédjénou…).
- **Par aliment** : code FAO, nom français de la table, nom anglais, groupe, état (**cru** = pesé avant cuisson,
  **cuit** = tel que servi, **tel quel** = huile, lait, fruit, farine…), noms courants pour la recherche, et pour
  100 g de partie comestible : calories (kcal), protéines, glucides disponibles, lipides, AGS, fibres, sel (g).
- **Formes cuites** : la table distingue « bouilli (sans sel), égoutté » (ce qu'on a dans l'assiette, retenu) et
  « bouilli (ingrédient de recette) » (non retenu). Les viandes et poissons sont donnés crus (pour une recette pesée)
  et bouillis ou grillés.
- **Lecture des valeurs** : une valeur entre crochets (définition voisine du composant, par exemple fibres brutes)
  est gardée telle quelle ; « tr » (trace) vaut 0 ; une case vide reste **null**. Une seule case vide dans l'extrait :
  les AGS du pain de singe.
- **Contrôles** (`noyau/table-de-reference.test.ts`) : grammes entre 0 et 100, AGS ≤ lipides, calories cohérentes
  avec 4/4/9 (+ 2 pour les fibres) à ±15 %, huile de palme rouge à 99,8 g de lipides dont 48,5 g d'AGS. Une ligne de
  la table a été écartée parce qu'elle échoue à ce contrôle (bouillie de mil fermentée 01_102 : 69 kcal annoncées pour
  49 kcal de macronutriments). La ligne 10_015 (lait concentré sucré) a un nom français erroné dans la table (une note
  éditoriale) : le nom est corrigé par le script.
- **Mise à jour** : `node scripts/extraire-table-de-reference.ts [dossier du classeur dézippé]` (via PowerShell),
  la sélection des aliments est dans le script.

## Ce qui manque

- **Sucres** : la WAFCT 2019 ne donne pas les sucres (`docs/sucres.md`) : `sucres` est **null** partout, jamais 0
  inventé. Ciqual pourrait les apporter pour les aliments qu'elle couvre.
- **Sucres libres** : aucune table ne les donne ; ils dépendent de la recette (sucre ajouté, miel, sirop, jus). Ils
  restent **null** même pour le sucre, le miel ou les sodas : c'est à l'analyse de les estimer.
- **Sel** : la table donne le **sodium** ; sel = sodium × 2,5. Le sel ajouté à la cuisson n'est pas compté (les
  formes bouillies sont « sans sel »), sauf dans les plats composés.
- **Aliments absents** de la table : attiéké, poisson fumé (seulement « poisson entier séché »), arachide grillée,
  couscous de blé, jus de bissap, chocolat en poudre, plusieurs marques de cube (un seul bouillon-cube de
  bœuf, valeurs empruntées hors d'Afrique).
- **Plats composés** : calculés sur **une** recette type du Burkina Faso (une quantité d'huile par plat) ; ils ne
  remplacent pas une recette pesée.
- **Mesures ménagères** : la table est en grammes. Une description en louches, cuillères ou boules ne peut pas s'en
  servir sans conversion (NutriBench : une table en g/100 g n'aide pas, voire dégrade, avec des mesures ménagères ;
  voir `docs/fiabilite-des-estimations.md` § 2). Il faudra des équivalences étalonnées (louche, cuillère à soupe
  d'huile, boule de foufou…) avant de calculer à partir d'une description.

## Ce qui attend le ticket 36

La table n'est **pas** branchée sur l'analyse. Deux façons de s'en servir, à mesurer au banc d'essai :

1. **L'injecter dans la consigne** : simple, mais coûteux (le fichier fait environ 94 Ko ; même réduit à code, nom et
   7 valeurs, de l’ordre de 5 000 à 7 000 tokens par analyse) et l'IA reste libre de mal recopier ou de ne pas s'en
   servir.
2. **Faire choisir un code par l'IA et calculer côté code** : l'IA rend chaque Constituant avec ses grammes et, s'il
   figure dans la table, son code (ou un nom que `chercherAliments` retrouve) ; le noyau calcule avec `valeursPour`,
   et garde l'estimation de l'IA pour le reste (hors table, sucres, sucres libres). Plus régulier et traçable, mais
   demande un schéma de réponse modifié et une conversion des mesures ménagères.
