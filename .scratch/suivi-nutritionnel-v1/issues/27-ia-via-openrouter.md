# 27: IA via OpenRouter, un modèle par tâche et bascule automatique

**What to build:** L'IA passe par OpenRouter au lieu d'appeler Gemini directement. Chaque tâche a sa liste de modèles, essayés dans l'ordre : si un modèle est surchargé, en panne ou limité, le suivant répond, sans que je m'en aperçoive. Budget visé : environ 3 € par mois.

**Blocked by:** 31 (mise en ligne d'abord, en IA factice)

**Status:** done (remplacé par l'usage réel en ligne depuis le 30 novembre 2026)

Contexte (documentation OpenRouter lue le 27 novembre 2026) :

- API compatible OpenAI : `https://openrouter.ai/api/v1/chat/completions`, en-tête `Authorization: Bearer <clé>`.
- Bascule : paramètre `models` (liste par ordre de préférence), déclenchée sur toute erreur ; seul le modèle qui a répondu est facturé.
- JSON imposé : `response_format: { type: "json_schema", json_schema: { name, strict, schema } }` avec `provider.require_parameters: true`, pour n'envoyer qu'à des modèles qui le respectent.
- Photos : partie `image_url` avec une URL `data:image/jpeg;base64,…`.

Modèles retenus au départ (prix OpenRouter du 27 novembre 2026, à confirmer par le ticket 28) :

| Tâche | Modèles, dans l'ordre | Coût estimé |
|---|---|---|
| Analyse d'un Repas (environ 150 par mois) | `openai/gpt-6.1-terra`, `anthropic/claude-haiku-5.5`, `openai/gpt-6-luna` (banc d'essai du 30/11/2026) | environ 0,80 $ par mois |
| Rendez-vous du samedi, estimation des Objectifs (environ 5 par mois) | `openai/gpt-6.1-terra`, `anthropic/claude-haiku-5.5`, `anthropic/claude-sonnet-5.5` (Sonnet relégué le 28/11 : sa réflexion obligatoire coûtait environ 0,15 $ par Rendez-vous ; effort de réflexion « low » pour toutes les tâches) | quelques centimes |

- [x] Mode `openrouter` dans le port IA (`supabase/functions/_shared/ia.ts`), à côté de `factice` et `gemini` ; mêmes consignes, mêmes schémas, mêmes validations par le noyau.
- [x] Listes de modèles par tâche dans des secrets (`OPENROUTER_MODELES_ANALYSE`, `OPENROUTER_MODELES_REDACTION`), avec les listes ci-dessus par défaut : changer de modèle ne demande pas de redéploiement de code.
- [x] Le modèle qui a réellement répondu est enregistré avec le résultat (ou au moins journalisé), pour suivre la bascule et le coût.
- [x] Erreurs : une réponse non conforme au schéma reste un échec d'analyse (le Repas reste en attente, comme aujourd'hui) ; délai maximal par appel.
- [x] Tests : le mode factice reste celui des tests ; un test du mode `openrouter` contre un faux serveur OpenRouter (requête envoyée : modèles, schéma, image ; réponse lue).
- [x] Les consignes (prompts) vivent dans un dossier `prompts/` à la racine du dépôt, un fichier `.txt` par action (`analyse-repas.txt`, `estimation-objectifs.txt`, `rendez-vous-du-samedi.txt`, puis `verification-web.txt` au ticket 30). Chaque fichier donne : le nom de l'action, quand elle est appelée, le texte exact envoyé au modèle (avec les emplacements remplis par l'app, ex. `{{regles}}`, `{{objectifs_restants}}`), et la réponse attendue (champs, unités, contraintes du schéma JSON). L'utilisateur doit pouvoir les lire et les modifier ; ce fichier est la seule source : les Edge Functions le lisent (fichier embarqué au déploiement), aucune copie du texte dans le code. Un test vérifie que chaque emplacement est bien rempli.
- [x] Documenter dans le README : création de la clé OpenRouter, limite de dépense sur la clé, protection des données (refuser l'entraînement sur les données dans les réglages OpenRouter), secrets à poser. Nouvel ADR « IA via OpenRouter ».
- [x] Essai réel en local (backend local, clé dans `supabase/functions/.env`, jamais commitée) : une analyse texte, une analyse photo, une estimation d'Objectifs, un Rendez-vous.

## Avancement

- `prompts/analyse-repas.txt`, `estimation-objectifs.txt`, `rendez-vous-du-samedi.txt` : texte des consignes repris à l'identique ; emplacements `{{…}}` remplis par `valeursAnalyse` / `valeursEstimation` / `valeursRendezVous` (`_shared/ia.ts`). Lecture par le noyau (`noyau/consignes.ts`, testée) ; fichiers embarqués au déploiement (`static_files`, `supabase/config.jsonc`). Vérifié en ligne : `sante` lit les trois.
- Écart assumé : la demande d'analyse contient toujours les lignes « Constituants actuels » et « Précision » (« aucun » / « aucune » quand il n'y en a pas), au lieu de les omettre.
- `_shared/openrouter.ts` : liste `models`, schéma JSON strict (contraintes de valeur retirées, vérifiées par le noyau), `require_parameters` et `data_collection: "deny"`, plafond de tokens, délai (50 s analyse, 110 s rédaction, sous la limite de 150 s d'une Edge Function). Le modèle qui a répondu et le coût sont journalisés (pas encore enregistrés avec le Repas). Messages d'erreur courts : ils s'affichent dans la fiche du Repas.
- Tests (projet vitest `fonctions`) : cohérence fichiers / code, requête, lecture de la réponse (morceaux, coupure, non-JSON, refus), erreurs. Pas de test de bout en bout de `iaOpenRouter` (il lit les consignes avec Deno).
- À vérifier à l'essai réel : `data_collection: "deny"` avec `require_parameters` laisse-t-il un fournisseur à chaque modèle de la liste ?
