# Suivi nutritionnel anti-cholestérol

Application personnelle (un seul utilisateur) de suivi nutritionnel, centrée sur le contrôle d'un cholestérol d'origine génétique, avec des suggestions de cuisine africaine adaptées.

## Langage

### Journal

**Repas** :
Ce que l'utilisateur a mangé à un moment donné, décrit librement en texte et/ou en photo, puis décomposé en Constituants.
_À éviter_ : Plat (sauf pour un Repas réutilisable), entrée, saisie

**Note** :
Le texte facultatif qui accompagne la photo d'un Repas (huile, cuisson, sauce, quantité). Elle tient la place de la description texte et l'IA la lit avec la photo.
_À éviter_ : Légende, commentaire (réservé au Commentaire du repas)

**Constituant** :
Un aliment d'un Repas, avec sa quantité estimée et ses valeurs nutritionnelles. Les totaux d'un Repas sont la somme de ses Constituants.
_À éviter_ : Ingrédient, aliment, composant

**Table de référence** :
Les valeurs officielles pour 100 g (table FAO/INFOODS de l'Afrique de l'Ouest 2019) d'environ 150 aliments courants, chacun avec son code FAO et son état (cru, cuit, tel quel), versionnées dans le noyau métier. Sucres et sucres libres n'y figurent pas. Voir `docs/table-de-reference.md`.
_À éviter_ : base, référentiel, CIQUAL (une autre table)

**Équivalent en cuisine** :
La quantité d'un Constituant exprimée avec un ustensile (« 1 louche », « 2 c. à soupe »). Corriger la quantité ou le nombre d'ustensiles recalcule les nutriments en proportion, sans nouvelle analyse.
_À éviter_ : Mesure (réservé à la Pesée), portion

**Précision** :
Un texte ajouté après coup à un Repas pour corriger son analyse (« j'ai ajouté une cuillère d'huile »). Elle est conservée et relue à chaque relance de l'analyse, qui régénère les Constituants et le Commentaire.
_À éviter_ : Note (réservé à la photo), correction

**Indice de confiance** :
À quel point se fier aux chiffres d'un Repas analysé : haute (quantités données pour les aliments qui comptent, huile comprise), moyenne ou basse (photo seule sans quantités), avec une raison courte et, sous haute, ce qu'il faut préciser pour l'améliorer. Donné par l'IA à chaque analyse et réécrit à chaque relance ; l'huile et les matières grasses des sauces comptent en premier. Affiché sur la carte du Repas seulement s'il n'est pas haut. Pour une part de Plat cuisiné : haute avec le poids de la marmite cuite, moyenne au plus sans lui. Un Repas en attente n'en a pas ; un Repas tiré d'un Plat reprend celui du Plat, s'il en a un (seul le Plat issu d'une part de Plat cuisiné en garde un).
_À éviter_ : Fiabilité, précision (réservé à la Précision), score

**Vérification sur le web** :
Une relance de l'analyse d'un Repas, demandée par l'utilisateur, où l'IA s'aide d'une recherche web (produit de marque, plat peu connu). Les pages consultées s'ajoutent à la fin du Commentaire, sous « Sources ». Payante, elle est limitée à 10 par 24 heures et jamais automatique.
_À éviter_ : Recherche, analyse web

**Plat** :
Un modèle réutilisable de Repas (par exemple un plat de batch cooking), avec ses Constituants pour une portion. Réutiliser un Plat en copie les Constituants dans un nouveau Repas ; modifier le Plat ne change jamais les Repas déjà enregistrés. La première part analysée d'un Plat cuisiné devient automatiquement un Plat.
_À éviter_ : Recette (réservé aux suggestions du samedi), repas global, modèle

**Plat cuisiné** :
Ce que l'utilisateur a mis dans une marmite qu'il a cuisinée : nom, date de cuisson, ingrédients avec leurs quantités (grammes pesés surtout ; louches et cuillères converties par l'IA) et, s'il a pu la peser, le poids de la marmite cuite. Pas de nombre de parts. Une part se décrit depuis le Plat cuisiné (« 300 g de sauce », plus ce qui n'était pas dans la marmite) et l'IA la calcule d'après la marmite ; la première part analysée devient un Plat (« Mafé du 7/12 : ma part »). Il peut venir d'une Recette (« Je l'ai cuisinée »). Il peut aussi se décrire en quelques phrases (« Décris ta marmite », dictées au micro du clavier) : l'IA lit ce texte et remplit le formulaire (nom, ingrédients avec leur quantité telle que dite, poids cuit), que l'utilisateur relit avant d'enregistrer ; le texte dicté est gardé avec le Plat cuisiné et donné à l'IA à l'analyse d'une part.
_À éviter_ : Plat (le modèle réutilisable d'une part), Recette (la suggestion du samedi), marmite (seule), batch

**Coefficient de portion** :
Le multiplicateur (×0,5, ×1,5…) appliqué aux Constituants d'un Plat quand on le réutilise dans un Repas.
_À éviter_ : Ratio, facteur

**Commentaire du repas** :
Une courte appréciation d'un Repas par l'IA : point fort, point faible, amélioration possible, au regard des Règles du médecin.
_À éviter_ : Avis, feedback, analyse

**Hydratation** :
L'eau et les boissons sans calories (thé, tisane non sucrés) bues pendant une Journée. Toute boisson qui apporte des calories est un Repas.
_À éviter_ : Boissons

**Repas en attente** :
Un Repas pas encore analysé par l'IA : saisi sans réseau, ou dont l'analyse a échoué. Il n'est pas compté dans les jauges. Saisi sans réseau, il est envoyé et analysé automatiquement au retour du réseau ; sinon, l'analyse se relance depuis sa fiche.
_À éviter_ : Brouillon, repas hors ligne

**Type de repas** :
Petit-déjeuner, déjeuner, dîner ou collation. Il est déduit de l'heure du Repas et modifiable.
_À éviter_ : Moment, créneau

**Plats de la semaine** :
Les Recettes du dernier Rendez-vous du samedi, automatiquement disponibles comme Plats (une portion chacune) en tête de la saisie rapide.
_À éviter_ : Batch, restes

**Journal des repas** :
L'historique chronologique de tous les Repas enregistrés.
_À éviter_ : Historique, log

**Journée** :
La période de 00 h 00 à 23 h 59 dans le fuseau horaire du téléphone, à laquelle chaque Repas est rattaché.
_À éviter_ : Jour calendaire

**Semaine** :
Les Journées du lundi au dimanche de la semaine en cours, utilisées par le récapitulatif du Dashboard et l'Objectif hebdomadaire.
_À éviter_ : 7 derniers jours (c'est la Période d'analyse)

### Objectifs

**Profil** :
Les données corporelles et personnelles de l'utilisateur (poids, taille, âge, sexe, niveau d'activité) qui servent à estimer les Objectifs journaliers.
_À éviter_ : Compte, fiche patient

**Objectifs personnels** :
Ce que l'utilisateur veut obtenir, en texte libre (« réduire le sucre », « prendre 2 kg en 6 mois »). L'IA s'en sert pour estimer les Objectifs journaliers.
_À éviter_ : Buts, souhaits, Objectifs (seul, ambigu avec Objectifs journaliers)

**Estimation des Objectifs** :
La proposition d'Objectifs journaliers faite par l'IA à partir du Profil, des Objectifs personnels et des Règles du médecin. Elle ne s'applique qu'après validation de l'utilisateur.
_À éviter_ : Calcul des objectifs, recommandation

**Pesée** :
Une mesure datée du poids de l'utilisateur, une par Journée. Le poids du Profil est celui de la dernière Pesée. Une mesure lue dans Health Connect devient une Pesée seulement si la Journée n'en a pas déjà une (la Pesée existante, saisie à la main ou déjà importée, n'est jamais remplacée).
_À éviter_ : Mesure, relevé

**Pas du jour** :
Le nombre de pas depuis minuit, lu dans Health Connect et seulement affiché : l'activité n'ajuste jamais les Objectifs journaliers.
_À éviter_ : Activité (trop large), calories dépensées

**Notification du soir** :
Le rappel avant le dîner, avec ce qui reste dans les Plafonds et Plages, les Cibles à compléter et l'eau qui manque, recalculé après chaque Repas ou ajout d'eau.
_À éviter_ : Alerte, rappel du soir

**Objectif de poids** :
La variation de poids visée et son échéance (par exemple +2 kg en 6 mois), chiffrée pour la courbe de poids. Elle complète les Objectifs personnels.
_À éviter_ : But, cible de poids

**Objectif journalier** :
La valeur cible ou le plafond d'un nutriment (ou de l'eau) pour une Journée. C'est la seule source des seuils chiffrés.
_À éviter_ : Quota, limite, seuil (dans les Règles du médecin)

**Objectif hebdomadaire** :
L'Objectif journalier multiplié par 7. Il n'est jamais saisi directement.
_À éviter_ : Quota hebdo

**Plafond** :
Un Objectif journalier à ne pas dépasser (AGS, Sucres libres, Sel).
_À éviter_ : Limite, maximum

**Sucres libres** :
Les sucres ajoutés par le fabricant, le cuisinier ou à table (sucre, miel, sirops, mélasse), plus tous les sucres des jus de fruits (même 100 %), des smoothies et des concentrés : définition de l'OMS. Pas les sucres des fruits et légumes entiers ni du lait nature. Ils portent le Plafond de sucre, par défaut moins de 10 % de l'Objectif de calories (OMS) ; une Règle du médecin prime. Estimés par l'IA pour chaque Constituant, toujours compris dans les Sucres totaux. Voir `docs/sucres.md`.
_À éviter_ : Sucres ajoutés (qui ne comptent pas les jus), sucre (seul), sucres rapides

**Sucres totaux** :
Tous les sucres d'un aliment (glucose, fructose, saccharose, lactose…), naturels ou libres. Affichés pour information : ils n'ont jamais d'Objectif ni d'alerte, pour ne pas décourager les fruits et le lait.
_À éviter_ : Sucres (seul, dans l'app), sucres naturels (qui n'en sont qu'une partie)

**Cible** :
Un Objectif journalier à atteindre au minimum (Protéines, Fibres, Hydratation).
_À éviter_ : Minimum, quota

**Plage** :
Un Objectif journalier à respecter à ±10 % près, en dessous comme au-dessus (Calories, Glucides, Lipides).
_À éviter_ : Fourchette, intervalle

**Règles du médecin** :
Les consignes médicales en texte libre (aliments à privilégier ou à éviter, conseils). Elles guident l'IA et ne contiennent pas de seuils chiffrés.
_À éviter_ : Prescription, recommandations médecin

### Rendez-vous du samedi

**Rendez-vous du samedi** :
L'ensemble produit chaque samedi matin : un Bilan de la semaine, des Recettes suggérées, des suggestions de petit-déjeuner et une Liste de courses.
_À éviter_ : Menu de la semaine, planning

**Recette** :
Un plat suggéré par l'IA lors du Rendez-vous du samedi, avec ingrédients, étapes et nutriments estimés par portion. Une Recette peut être enregistrée comme Plat.
_À éviter_ : Plat (avant enregistrement), suggestion, menu

**Petit-déjeuner nomade** :
Un petit-déjeuner suggéré qui se mange en marchant ou dans les transports ; il peut être cuisiné à l'avance. Les autres petits-déjeuners suggérés (idées de petit-déjeuner rapide) ne demandent rien à cuire : des aliments prêts à manger, assemblés en 5 minutes au plus.
_À éviter_ : Petit-déjeuner à emporter, snack

**Bilan de la semaine** :
Le court texte qui résume la Période d'analyse et explique ce qui a orienté les Recettes.
_À éviter_ : Rapport, résumé

**Liste de courses** :
La liste des ingrédients des Recettes sélectionnées et des petits-déjeuners suggérés, rangée par Recette, avec cases à cocher et articles ajoutés à la main.
_À éviter_ : Panier, liste d'achats

**Période d'analyse** :
Les 7 Journées qui précèdent le samedi (du samedi précédent au vendredi), sur lesquelles se fondent les suggestions de la semaine.
_À éviter_ : Semaine écoulée, lundi–vendredi

### Données

**Export** :
La copie de toutes les données du compte, en un ZIP de tableaux CSV (un par table) que l'utilisateur enregistre hors de l'app, avec les photos des Repas si l'option « Inclure les photos » est activée (sinon listées par lien temporaire). C'est la seule sauvegarde : la base gratuite n'en fait pas.
_À éviter_ : Sauvegarde (pour l'export de l'app), backup, téléchargement

**File d'envoi** :
Les actions faites sans réseau (cocher une course, ajouter un article ou de l'eau, enregistrer un Repas depuis un Plat, saisir un Repas en attente), gardées sur le téléphone et envoyées dans l'ordre au retour du réseau. En attendant, l'écran les ajoute aux dernières valeurs synchronisées.
_À éviter_ : Brouillons, synchronisation (pour la file elle-même), mode avion

### IA

**Consignes** :
Le texte envoyé au modèle de langage pour une action (analyse d'un Repas, estimation des Objectifs, Rendez-vous du samedi) : un fichier par action dans `prompts/`, lisible et modifiable, avec les emplacements `{{…}}` que l'app remplit et la réponse attendue.
_À éviter_ : Prompt (dans l'app et la documentation), instructions

**Modèle d'IA** :
Le modèle de langage qui répond à une tâche : l'analyse des Repas, ou la rédaction (estimation des Objectifs, Rendez-vous du samedi). L'utilisateur en choisit un par tâche dans les Réglages, parmi une liste fermée affichée du moins cher au plus cher avec un prix indicatif ; si le modèle choisi ne répond pas, les modèles de secours prennent le relais.
_À éviter_ : IA (pour le modèle lui-même), moteur, LLM
