# 36a: Indice de confiance

**What to build:** Chaque Repas analysé affiche à quel point je peux me fier à ses chiffres : confiance haute,
moyenne ou basse, avec une raison courte (« photo seule, quantité d'huile inconnue ») et, sous haute, ce qu'il faut
préciser pour l'améliorer. Je sais alors quand appuyer sur « Préciser ».

**Blocked by:** None (can start immediately). Décisions : ticket 36.

**Status:** ready-for-human (en ligne depuis le 7 décembre 2026 ; reste l'essai sur le téléphone et la validation des choix)
`analyser-repas` et mise à jour sans build, dans cet ordre)

- [x] L'IA rend, avec chaque analyse, un niveau (haute, moyenne, basse), une raison et, sous haute, ce qu'il faut
      préciser ; consigne : haute si les quantités sont données (ou Repas tiré d'un Plat cuisiné, ticket 36c),
      basse pour une photo seule sans quantités, l'huile des sauces comptant en premier.
- [x] Le noyau métier valide le niveau ; l'IA factice en rend un.
- [x] Enregistré avec le Repas (nouvelle migration), réécrit à chaque relance. ~~Un Repas réutilisé depuis un Plat
      reprend la confiance du Repas dont le Plat est issu~~ : reporté au ticket 36c (voir les choix ci-dessous).
- [x] Affiché sur la carte du Repas (discret) et dans sa fiche (raison + quoi préciser, près du bouton « Préciser »).
- [x] Terme « Indice de confiance » ajouté au GLOSSARY.
- [x] Livrable par une mise à jour sans build (ticket 32) : aucune dépendance native ajoutée.

## Ce qui a été fait

- **Consigne** (`prompts/analyse-repas.txt`) : paragraphe « Indice de confiance » (haute, moyenne, basse ; l'huile et
  les matières grasses des sauces d'abord ; une sauce dont l'huile n'est pas donnée n'est jamais haute) et champ
  `confiance` { niveau, raison, a_preciser } dans la réponse attendue. Rien n'est dit des Plats cuisinés (36c).
- **Schéma** (`supabase/functions/_shared/ia.ts`, `SCHEMA_ANALYSE`) : `confiance` obligatoire, `niveau` en enum ;
  `a_preciser` est un texte (vide sous haute) plutôt que « texte ou null », que le mode strict n'accepte pas chez tous
  les fournisseurs. Gemini reçoit le même schéma.
- **Noyau** (`noyau/analyse.ts`) : `AnalyseRepas.confiance`, `NIVEAUX_DE_CONFIANCE`, `libelleDeConfiance`,
  `indiceSurLaCarte`. Raison et « à préciser » ramenés à une ligne ; « à préciser » vide ou sous haute → null.
- **IA factice** : haute si la description ou la précision donne une quantité (« 200 g », « 1 c. à soupe »), basse
  pour une photo sans note ni précision, moyenne sinon.
- **Base** (`supabase/migrations/20261207150000_indice_de_confiance.sql`) : colonnes `confiance` (text, check
  haute/moyenne/basse), `confiance_raison`, `confiance_a_preciser` sur `repas`, contrainte de cohérence ;
  `enregistrer_analyse` reçoit un 4e paramètre `p_confiance jsonb default null` (l'ancienne version à 3 paramètres
  est retirée pour éviter l'ambiguïté ; droits identiques). Migration rejouable sans dommage.
- **App** : colonnes lues avec le Repas (et donc mises en cache avec `repas:<journée>`), libellé « Confiance
  moyenne / basse » sous le titre de la carte de l'accueil (rien sous haute), et dans la fiche, en tête de la carte
  « Précision » : « Confiance basse : raison » puis « À préciser : … ». L'Export prend toutes les colonnes
  (`select("*")`) : rien à changer.
- **Tests** : `noyau/analyse.test.ts`, `supabase/functions/_shared/ia.test.ts`, `tests/backend/indice-de-confiance.test.ts`.

## Choix faits (à valider)

- **Niveau inconnu → l'analyse est refusée** (comme une unité inconnue), pas de repli sur « basse » : le schéma
  imposé rend le cas presque impossible, et un repli masquerait une réponse mal formée. L'utilisateur voit
  « la réponse de l'IA n'était pas exploitable, réessaie ». Les textes, eux, sont corrigés (une ligne, null si vide).
- **Repas tiré d'un Plat : pas d'Indice de confiance** (null, rien d'affiché). Le reprendre demanderait de le stocker
  sur le Plat : **à reprendre au ticket 36c** (un Plat cuisiné donnera une confiance haute).
- **Correction à la main** des Constituants (quantité, ajout, suppression) : l'Indice de confiance ne change pas ;
  seule une relance de l'analyse le réécrit.
- **Relance qui échoue** : le Repas garde ses Constituants et son Indice de confiance précédents (cohérents entre eux).
- **Affichage** : sur la carte, le libellé prend la place du petit texte sous le titre (comme « Envoi en attente ») ;
  pas de couleur d'alerte, pour rester discret.

## À faire pour la mise en ligne

1. Appliquer la migration en ligne **avant** la mise à jour de l'app : l'app lit les nouvelles colonnes, et la
   lecture des Repas échouerait sans elles. L'ancienne `analyser-repas` continue de fonctionner (sans Indice).
2. Déployer `analyser-repas` (consigne, schéma, enregistrement de l'Indice).
3. Mise à jour sans build de l'app (ticket 32).

Le test backend « vient de l'analyse par l'IA » ne passe qu'avec les Edge Functions servies depuis cette branche
(le Supabase local servait le dossier principal pendant le développement) ; les autres passent.

## Mise en ligne (7 décembre 2026)

Migration `20261207150000_indice_de_confiance` appliquée en ligne, `analyser-repas` déployée (avec la table FAO du
ticket 36b), app livrée par la mise à jour sans build `dc9e8bda` (canal preview). Reste : vérifier sur le téléphone.
