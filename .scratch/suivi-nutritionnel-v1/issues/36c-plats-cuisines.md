# 36c: Plats cuisinés

**What to build:** Quand je cuisine, je note ce que j'ai mis dans la marmite (en grammes pesés) et, si je peux, le
poids de la marmite cuite. La première fois que j'en mange, je pèse ma part : l'app la calcule d'après la marmite, et
ce Repas devient un Plat que je réutilise ensuite (×1, ×0,5, ×1,5). Je garde l'historique de ce que j'ai cuisiné.

**Blocked by:** 36a (confiance haute pour un Repas tiré d'un Plat cuisiné). 36b décide si la table FAO est dans la
consigne. Décisions : ticket 36.

**Status:** ready-for-human (en ligne depuis le 7 décembre 2026 ; reste l'essai sur le téléphone et la validation des choix)
`analyser-repas` et mise à jour sans build, dans cet ordre)

- [x] « J'ai cuisiné » : nom, date, ingrédients avec quantités (grammes surtout ; louches et cuillères converties
      par l'IA), poids de la marmite cuite **facultatif**. Pas de nombre de parts.
- [x] Bouton « Je l'ai cuisinée » sur chaque Recette du samedi : la même saisie, préremplie avec ses ingrédients.
- [x] Ajout possible d'un plat cuisiné avant (date libre), pour l'historique.
- [x] Onglet Saisie : section « Mes plats cuisinés », les récents en haut, l'historique complet ensuite.
- [x] Première part : depuis un Plat cuisiné, je décris ma part (« 300 g de sauce ») et ce qui n'était pas dans la
      marmite (riz cuit à part, fruit) ; l'IA estime à partir de la composition de la marmite et de son poids cuit
      (sinon elle estime l'évaporation) ; confiance haute avec le poids cuit, moyenne sans.
- [x] Ce premier Repas devient un Plat (« Mafé du 7/12 : ma part »), réutilisé avec le Coefficient de portion.
- [x] Synchronisation et Export comprennent les Plats cuisinés ; terme ajouté au GLOSSARY (distinct de Plat et de
      Recette).

## Ce qui a été fait

- **Base** (`supabase/migrations/20261207170000_plats_cuisines.sql`, rejouable sans dommage) :
  - tables `plats_cuisines` (nom, `cuisine_le`, `poids_cuit_g` facultatif et > 0) et `ingredients_de_plat_cuisine`
    (position, nom, quantité **en texte** telle que saisie : « 800 g », « 3 louches »), RLS par `user_id` comme les
    Plats ;
  - `repas.plat_cuisine_id` (la part d'un Plat cuisiné), `plats.plat_cuisine_id`, `plats.repas_origine_id`,
    `plats.confiance`, `plats.confiance_raison` (null pour les autres Plats) ; un seul Plat par Plat cuisiné (index
    unique) ; supprimer un Plat cuisiné garde ses parts et son Plat (liens remis à null) ;
  - `enregistrer_plat_cuisine(p_id, p_nom, p_cuisine_le, p_poids_cuit_g, p_ingredients)` : crée ou remplace
    (modification), identifiant choisi par le téléphone ;
  - `enregistrer_analyse` (même signature) : à la **première analyse réussie** d'une part, crée le Plat
    « Mafé du 7/12 : ma part » avec les Constituants et l'Indice de confiance du Repas ; chaque relance de l'analyse
    de ce même Repas met le Plat à jour ; un Plat supprimé n'est jamais recréé ;
  - `enregistrer_repas_depuis_plat` reçoit `p_confiance jsonb default null` (ancienne version à 6 paramètres
    retirée ; une app pas encore mise à jour continue de fonctionner, sans Indice) ;
  - droits de colonnes sur `plats` : insert des nouvelles colonnes et update de la confiance accordés (seul
    `rendez_vous_id` reste interdit à l'utilisateur, ticket 14).
- **IA** : emplacement `{{plat_cuisine}}` dans `prompts/analyse-repas.txt` (documenté dans l'en-tête ; « aucun » hors
  Plat cuisiné), rempli par `valeursAnalyse` (nom, date, ingrédients, poids cuit ou « non pesé (estime
  l'évaporation) ») ; consigne : convertir louches et cuillères, calculer la marmite puis la rapporter à la part
  (part ÷ poids cuit), estimer l'évaporation sans poids cuit, un Constituant par ingrédient de la marmite, le reste
  (riz à part, fruit) estimé comme d'habitude ; confiance haute avec poids cuit et part pesée, moyenne sinon.
  `analyser-repas` lit le Plat cuisiné du Repas ; le noyau (`plafonnerLaConfiance`) ramène à moyenne une confiance
  haute sans poids cuit, quoi qu'en dise le modèle. IA factice : moyenne sans poids cuit, « Plat cuisiné : … » dans
  le Commentaire. La table FAO est déjà jointe (36b).
- **Noyau** (`noyau/plats-cuisines.ts`) : classement récents (14 jours au plus) / plus anciens, préremplissage
  depuis une Recette (toutes ses portions, « 30 ml (2 c. à soupe) »), lecture de la saisie (messages affichables),
  description de la part (« Mafé : 300 g de sauce. En plus : 150 g de riz cuit à part »), plafond de confiance.
- **App** :
  - onglet Saisie : carte « Mes plats cuisinés » (bouton « J'ai cuisiné », les récents, puis « Plus ancien (N) »
    replié) entre « Nouveau Repas » et les Plats ;
  - `plat-cuisine/saisie` : nom, « Cuisiné le » (aujourd'hui par défaut, date libre jusqu'à aujourd'hui), lignes
    ingrédient + quantité (ajouter, retirer), poids de la marmite cuite facultatif ; aussi pour « Modifier » ;
  - `plat-cuisine/[id]` : « Ta part, à réutiliser » (lien vers le Plat, dès qu'il existe), « Manger une part »
    (« Ma part » + « En plus, hors de la marmite ») qui analyse et ouvre le Repas, la marmite, Modifier, Supprimer ;
  - Rendez-vous du samedi : « Je l'ai cuisinée » sur chaque Recette, sauf les petits-déjeuners rapides (rien à
    cuire) ; ouvre la saisie préremplie ;
  - fiche du Repas : ligne « Part d'un plat cuisiné › » ; fiche du Plat : son Indice de confiance s'il en a un ;
  - un Repas tiré d'un Plat reçoit l'Indice du Plat (file d'envoi comprise, affiché aussi hors ligne).
- **Synchro** : liste (`plats-cuisines`) et chaque Plat cuisiné (`plat-cuisine:<id>`) en cache, les récents
  préchargés ; une part saisie hors ligne devient un Repas en attente qui garde son Plat cuisiné
  (`repas_en_attente.platCuisineId`). Créer ou modifier un Plat cuisiné demande le réseau, comme un Plat.
- **Export** : `plats_cuisines` et `ingredients_de_plat_cuisine` ajoutés ; le test « toutes les tables » lit aussi
  `create table if not exists`.
- **GLOSSARY** : « Plat cuisiné » ajouté ; « Plat » et « Indice de confiance » mis à jour.
- **Tests** : `noyau/plats-cuisines.test.ts`, `supabase/functions/_shared/ia.test.ts`,
  `app/src/synchro/projection.test.ts`, `tests/backend/plats-cuisines.test.ts`.

## Choix faits (à valider)

- **Quantités en texte libre** (« 800 g », « 3 louches ») plutôt qu'un nombre et une unité : l'IA convertit, la
  saisie reste rapide, et le préremplissage depuis une Recette donne « 300 g (2 louches) » à corriger.
- **Le Plat est créé automatiquement** à la première analyse réussie d'une part (dans `enregistrer_analyse`, côté
  base, donc aussi pour une part saisie hors ligne), une seule fois par Plat cuisiné. Il contient **toute** la part,
  y compris ce qui n'était pas dans la marmite (riz, fruit) : on retire un Constituant depuis la fiche du Plat si on
  veut. Une **relance** de l'analyse de cette première part (précision) met le Plat à jour ; une correction à la main
  des Constituants du Repas, non. Une seconde part analysée ne crée pas de second Plat.
- **Confiance** : stockée sur le Plat (niveau et raison, pas « à préciser », qui concerne la première part) et
  copiée sur chaque Repas tiré du Plat. Les autres Plats : null, comme avant. Sans poids cuit, le code ramène une
  confiance haute à moyenne.
- **Description du Repas** : « Mafé : 300 g de sauce. En plus : 150 g de riz cuit à part », pour qu'il se
  reconnaisse dans le Journal.
- **« Je l'ai cuisinée »** absent des petits-déjeuners rapides (rien à cuire).
- **Date de cuisson** : pas après aujourd'hui dans le sélecteur ; un plat daté dans le futur resterait parmi les
  récents.
- **Pas de lien vers la Recette d'origine** : la saisie est seulement préremplie (les Recettes sont remplacées à
  chaque Rendez-vous).

## À faire pour la mise en ligne

1. Appliquer la migration `20261207170000_plats_cuisines` en ligne **avant** tout le reste : la nouvelle
   `analyser-repas` et l'app lisent les nouvelles colonnes. L'ancienne `analyser-repas` et l'app actuelle continuent
   de fonctionner avec la migration appliquée.
2. Déployer `analyser-repas` (consigne avec `{{plat_cuisine}}`, lecture du Plat cuisiné, plafond de confiance).
3. Mise à jour sans build de l'app (ticket 32) : aucune dépendance native ajoutée (le sélecteur de date existait).

Le test backend « analyser-repas estime la part d'après la marmite » ne passe qu'avec les Edge Functions servies
depuis cette branche (le Supabase local servait le dossier principal pendant le développement) ; les autres passent.

## Mise en ligne (7 décembre 2026)

Migration `20261207170000_plats_cuisines` appliquée en ligne, `analyser-repas` déployée, app livrée par la mise à jour
sans build `73a5e486` (canal preview). Reste : vérifier sur le téléphone.
