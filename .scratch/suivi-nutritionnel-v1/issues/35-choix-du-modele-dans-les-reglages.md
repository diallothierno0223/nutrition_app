# 35: Choix du modèle d'IA dans les Réglages

**What to build:** Dans Réglages, une page « Modèle d'IA » me laisse choisir le modèle qui analyse mes Repas (et
éventuellement celui qui rédige les Objectifs et le Rendez-vous du samedi). La liste est triée du moins cher au plus
cher, avec le prix indicatif de chacun. Mon choix reste fixé jusqu'à ce que je le change ; les autres modèles restent
des secours automatiques si le mien ne répond pas.

**Blocked by:** 28 (banc d'essai : prix et qualité mesurés le 30/11/2026, voir `docs/banc-d-essai-modeles.md`).
Demande une build (nouvel écran) : à livrer avec la prochaine (ticket 30).

**Status:** ready-for-human (en ligne depuis le 7 décembre 2026 ; reste l'essai sur le téléphone et la validation des choix)
et build à mettre en ligne, et essai sur le téléphone)

## Idée de départ (30/11/2026)

Ordre proposé par l'utilisateur, du moins cher au plus cher : gpt-6-luna, claude-haiku-5.5, gpt-6.1-terra,
gpt-6.2-sol, claude-sonnet-5.5, gemini-4-hydrogen, puis les plus chers (gpt-6.2-astra…). Défaut : gpt-6.1-terra
(le plus juste au banc d'essai, environ 0,82 $ pour 150 analyses par mois).

## Décisions (par défaut, à valider par l'utilisateur)

- [x] **Deux choix** : « Analyse des Repas » et « Rédaction » (estimation des Objectifs, Rendez-vous du samedi).
      Défaut affiché : `openai/gpt-6.1-terra` pour les deux. Tant que rien n'est enregistré (colonne vide), le serveur
      garde la liste par défaut telle quelle.
- [x] **Liste fermée** : constante `MODELES_D_IA` du noyau (`noyau/modeles.ts`), partagée par l'app et les Edge
      Functions : identifiant, nom, prix indicatif ($ par million de tokens, entrée / sortie), coût mesuré par analyse,
      photos acceptées, remarque. Six modèles, du moins cher au plus cher au coût réel d'une analyse : gpt-6-luna
      (moins fiable sur photo), claude-haiku-5.5, gpt-6.1-terra (recommandé), gpt-6.2-sol, claude-sonnet-5.5,
      gemini-4-hydrogen. Écartés : deepseek-v4.1-flash (inutilisable au banc d'essai), les Astra (trop chers). La
      mettre à jour : modifier la constante, puis build et déploiement des fonctions.
- [x] **Prix figés** dans l'app avec leur date (`DATE_DES_PRIX` = 30/11/2026), jamais relus depuis OpenRouter. Ils
      sont déduits des coûts réels rapportés par OpenRouter au banc d'essai (tokens d'entrée et de sortie de chaque
      analyse) : Luna et Haiku 0,1 / 0,5 $, Terra 1 / 5 $, Hydrogen 1,5 / 7,5 $, Sonnet 2 / 10 $. **gpt-6.2-sol n'a
      pas été mesuré** : « Prix non relevé », photos supposées acceptées, à confirmer.
- [x] **Secours** : liste envoyée à OpenRouter = le modèle choisi, puis la liste du secret `OPENROUTER_MODELES_*` ou,
      sans secret, `MODELES_PAR_DEFAUT`, sans doublon (`modelesParTache`, `_shared/ia.ts`). Le choix de l'utilisateur
      passe donc avant les secrets ; les secrets ne servent plus que de secours (et de liste quand rien n'est choisi).
- [x] **Avertissement** : la remarque de chaque modèle s'affiche sous son nom (Luna : moins fiable sur photo) ; un
      modèle sans photo serait marqué « sans photo » (aucun dans la liste actuelle).
- [x] **Stockage** : colonnes `modele_analyse` et `modele_redaction` de `reglages` (migration
      `20261207100000_choix_du_modele.sql`), nulles par défaut. La base ne vérifie que la forme (`fournisseur/modele`,
      100 caractères au plus) ; la liste fermée est appliquée par les Edge Functions, qui ignorent un identifiant
      inconnu (la liste peut changer sans migration). Lues avec la session de l'appelant (`analyser-repas`,
      `estimer-objectifs`, `generer-rendez-vous` à la demande) ou, pour la génération planifiée du samedi, avec le rôle
      de service filtré sur le compte (`_shared/modeles.ts`). Une lecture impossible n'empêche pas l'appel.
- [x] **Hors ligne** : lecture mise en cache et préchargée comme les autres Réglages ; l'enregistrement demande le
      réseau, comme les Réglages des notifications et du samedi.
- [x] **Export** : inclus d'office (le CSV `reglages` exporte toutes les colonnes).

## Critères d'acceptation

- [x] Je choisis un modèle dans Réglages ; mes analyses suivantes passent par lui (à vérifier dans OpenRouter après
      la mise en ligne).
- [x] Un identifiant de modèle hors de la liste est ignoré par le serveur (liste par défaut seule) ; un identifiant mal
      formé est refusé par la base.
- [x] Si mon modèle échoue, un secours répond, comme aujourd'hui (bascule OpenRouter sur la suite de la liste).

## Avancement

- Noyau : `noyau/modeles.ts` (+ tests) : liste, `lireChoixDesModeles`, `modelesAEssayer`, `libelleDuPrix`.
- Fonctions : `modelesParTache` dans `_shared/ia.ts` (+ tests), `iaDepuisEnvironnement(choix)`, lecture
  `_shared/modeles.ts`, branchée dans les trois Edge Functions.
- App : Réglages › « Modèle d'IA » (`app/src/app/reglages/modele.tsx`, `components/choix-du-modele.tsx`).
- Tests backend : `tests/backend/choix-du-modele.test.ts` (stockage, RLS, forme refusée, analyse et génération qui
  passent avec un choix hors liste). Non lancés le 7/12 : Docker et le Supabase local étaient arrêtés ; la migration
  n'a pas pu être appliquée au local.
- Reste en ligne : migration, déploiement des trois fonctions, build de l'app.
