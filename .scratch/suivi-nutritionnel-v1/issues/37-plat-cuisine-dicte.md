# 37: Plat cuisiné dicté en langage naturel

**What to build:** Pour enregistrer une marmite, je n'ai plus à taper chaque ingrédient sur sa ligne. Je dicte (micro du
clavier) ou j'écris en une phrase ce que j'ai cuisiné : « J'ai fait un mafé avec 4 cuisses de poulet, 3 courgettes,
200 g de pâte d'arachide, 2 louches d'huile… la marmite cuite pèse 2,3 kg ». Un bouton fait lire le texte par l'IA, qui
remplit le formulaire de « J'ai cuisiné » : nom du plat, une ligne par ingrédient avec sa quantité, poids de la marmite
cuite s'il est dit. Je vérifie, je corrige si besoin, j'enregistre. Objectif : le moins de friction possible, pour que
l'app tienne dans mon quotidien.

**Blocked by:** 36c (Plats cuisinés, fait).

**Status:** ready-for-human (en ligne depuis le 7 décembre 2026 ; reste l'essai sur le téléphone et la validation des choix)
`lire-plat-cuisine` et d'`analyser-repas`, et mise à jour sans build, dans cet ordre)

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

- [x] Champ « Décris ta marmite » et bouton « Remplir avec l'IA » sur l'écran « J'ai cuisiné » (création et
      modification, et depuis « Je l'ai cuisinée » d'une Recette).
- [x] Une Edge Function lit le texte et rend { nom, ingredients [{ nom, quantite }], poids_cuit_g } ; consigne dans
      `prompts/`, validée par le noyau ; erreurs lisibles (« l'IA n'a reconnu aucun ingrédient… »).
- [x] Le texte dicté est enregistré avec le Plat cuisiné et transmis à l'IA lors de l'analyse d'une part.
- [x] Tests : noyau (lecture de la réponse), fonctions (consigne, IA factice), backend (appel de la fonction).
- [x] Mise en ligne : migration (si colonne), déploiement de la nouvelle fonction et d'`analyser-repas`, mise à jour sans
      build.

## Ce qui a été fait

- **Base** (`supabase/migrations/20261207190000_plat_cuisine_dicte.sql`, rejouable sans dommage) : colonne
  `plats_cuisines.texte_dicte` (texte, facultatif, 2000 caractères au plus) ; `enregistrer_plat_cuisine` reçoit
  `p_texte_dicte text default null` (ancienne version à 5 paramètres retirée, mêmes droits : `authenticated` seulement).
  Null garde le texte déjà enregistré (c'est ce qu'envoie l'app actuelle, qui continue de fonctionner) ; un texte vide
  l'efface.
- **IA** :
  - nouvelle Edge Function `lire-plat-cuisine` : POST `{ texte }`, session obligatoire (vérifiée avant tout appel à
    l'IA), texte non vide et de 2000 caractères au plus (400 sinon), rend `{ nom, ingredients, poids_cuit_g }` sans
    rien enregistrer ; échec : 502 avec « La lecture de ta marmite a échoué : … » (même forme que l'analyse) ;
  - consigne `prompts/lecture-plat-cuisine.txt` (emplacement `{{texte}}`) : lire sans convertir ni calculer, quantité
    telle que dite (nombres en chiffres), nom et poids cuit vides/0 s'ils ne sont pas dits, rien d'inventé ;
    ajoutée à `NOMS_DE_CONSIGNES` (donc vérifiée par `sante`) et déclarée dans `supabase/config.jsonc` ;
  - `lirePlatCuisine` dans le Port IA : liste de modèles « analyse » (avec le Modèle d'IA choisi, ticket 35), schéma
    strict `SCHEMA_LECTURE_PLAT_CUISINE` (toutes les propriétés obligatoires, aucun type « ou null » : nom vide, poids
    0), même chemin pour OpenRouter et Gemini ; aucun ingrédient reconnu → `EchecIA` « l'IA n'a reconnu aucun
    ingrédient : dis ce que tu as mis dans la marmite, avec les quantités, puis relance » ;
  - IA factice déterministe : poids cuit lu dans la phrase qui parle de la marmite (« pèse 2,3 kg » → 2300), nom avant
    « avec », puis un ingrédient par morceau (virgules hors nombres, « et », point-virgule), quantité = nombre + unité ou
    ustensile connus (« 4 cuisses », « 200 g », « 2 louches ») ;
  - `analyser-repas` lit `texte_dicte` ; `{{plat_cuisine}}` se termine par « Description dictée : « … » » quand il y en
    a un ; la consigne d'analyse dit de s'en servir pour ce que les lignes ne disent pas, les lignes faisant foi.
- **Noyau** (`noyau/plats-cuisines.ts`) : `lirePlatCuisineDicte` (noms et quantités ramenés à une ligne et coupés à
  120 caractères, ingrédients sans nom ignorés, 30 au plus, poids arrondi au gramme, 0 → inconnu),
  `formulaireDejaRempli`, `remplirAvecLaLecture`, `TEXTE_DICTE_MAX` ; `PlatCuisine` et la saisie portent le texte dicté.
- **App** : carte « Décris ta marmite » en haut de « J'ai cuisiné » (création, modification, « Je l'ai cuisinée ») :
  grand champ multi-lignes (micro du clavier, aucun module natif) et « Remplir avec l'IA » (en attente pendant l'appel,
  bulle d'erreur lisible, bulle « Formulaire rempli : relis… » ensuite) ; confirmation avant de remplacer un nom, un
  poids ou des lignes déjà saisis. Le texte est enregistré avec le Plat cuisiné et relu dans sa fiche (« Ta
  description : … »). Hors ligne : « Pas de réseau : l'IA ne peut lire ta marmite qu'en ligne ».
- **Synchro / Export** : la fiche en cache porte `texte_dicte` (une copie en cache d'avant ce ticket le lit comme
  absent) ; l'Export lit chaque table en `select *` : la colonne y est d'office.
- **GLOSSARY** : « Plat cuisiné » complété (pas de nouveau terme). README : liste des consignes.
- **Tests** : `noyau/plats-cuisines.test.ts`, `supabase/functions/_shared/ia.test.ts`,
  `tests/backend/plat-cuisine-dicte.test.ts`.

## Choix faits (à valider)

- **Une quantité non dite reste vide** (« du sel ») : la ligne est gardée et le formulaire demande la quantité à
  l'enregistrement, plutôt que de perdre l'ingrédient ou de refuser toute la lecture.
- **Le nom et le poids cuit ne sont remplacés que s'ils sont dits** : partir d'une Recette puis dicter garde le nom
  de la Recette. Les ingrédients, eux, sont toujours remplacés en entier (pas de fusion).
- **Confirmation avant l'appel** (pas après) : si un nom, un poids ou une ligne est déjà saisi, « Remplacer ce qui est
  déjà saisi ? » ; Annuler n'appelle pas l'IA.
- **Plafonds** : 2000 caractères de texte (champ, fonction, noyau et base), 30 ingrédients lus, 120 caractères par nom
  ou quantité.
- **Pas de raison enregistrée** pour un échec de lecture : rien n'est enregistré à cette étape, l'erreur s'affiche
  seulement dans la bulle.
- **Modification depuis une app plus ancienne** : le texte dicté est gardé (paramètre absent = null = inchangé).

## À faire pour la mise en ligne

1. Appliquer la migration `20261207190000_plat_cuisine_dicte` en ligne **avant** le reste : la nouvelle
   `analyser-repas` et l'app lisent `texte_dicte`. L'app actuelle et l'`analyser-repas` actuelle continuent de
   fonctionner avec la migration appliquée.
2. Déployer `lire-plat-cuisine` (nouvelle, embarque `prompts/*.txt`) et `analyser-repas` ; `sante` aussi si l'on veut
   qu'elle liste la nouvelle consigne.
3. Mise à jour sans build de l'app (ticket 32) : aucune dépendance native ajoutée (dictée par le clavier).

Les tests backend qui appellent `lire-plat-cuisine` (3) et celui qui vérifie le texte dicté transmis par
`analyser-repas` ne passent qu'avec les Edge Functions servies depuis cette branche (le Supabase local servait le
dossier principal pendant le développement) ; les autres passent (migration appliquée localement).

## Mise en ligne (7 décembre 2026)

Migration `20261207190000_plat_cuisine_dicte` appliquée en ligne ; `lire-plat-cuisine`, `analyser-repas` et `sante`
déployées ; mise à jour sans build `9b58c5f9` (canal preview). Reste : vérifier sur le téléphone.
