# 31: Mise en ligne (Supabase et build autonome)

**What to build:** L'app fonctionne au quotidien sans mon PC : la base, les Edge Functions et l'IA tournent sur Supabase en ligne, et j'installe une APK autonome.

**Blocked by:** None (commencé avant le ticket 27 : mise en ligne en IA factice, puis bascule sur OpenRouter une fois le 27 fait)

**Status:** ready-for-human (comptes et mots de passe à créer par l'utilisateur), puis ready-for-agent

Étapes réservées à l'utilisateur : créer le projet Supabase (offre gratuite, région Europe), créer la clé OpenRouter, créer son compte dans l'app. L'agent fait le reste et dit exactement quoi saisir.

- [x] Projet Supabase créé ; `supabase link`, puis `supabase db push` (toutes les migrations, jamais `db reset`).
- [x] Edge Functions déployées (`supabase functions deploy`) ; vérifier que le noyau métier, importé hors de `supabase/`, est bien embarqué (case restée ouverte au ticket 02).
- [ ] Secrets des Edge Functions : d'abord `IA_MODE=factice` ; après le ticket 27, `IA_MODE=openrouter`, clé OpenRouter, listes de modèles. Jamais dans Git.
- [ ] Génération automatique du samedi : secrets Vault `url_projet` et `cle_service` (README), puis vérifier un déclenchement de `pg_cron`.
- [ ] Auth : inscriptions fermées une fois le compte créé (un seul utilisateur).
- [ ] App : profil EAS `preview` (APK autonome) avec l'URL et la clé publique du projet en variables d'environnement EAS ; build et installation.
- [ ] Recette sur le téléphone : saisie texte et photo, Plat, eau, notifications, Health Connect, Rendez-vous, Liste de courses, export, mode avion (tickets 17 et 18), en clair et en sombre.
- [ ] Mettre à jour le README (procédure de mise en ligne) et cocher les cases restées ouvertes des tickets 02, 03, 08, 17, 18, 21a et 21b.

## Avancement

- 28 novembre 2026 : projet `hfpbygptxqxxtfjamygr` lié ; les 18 migrations appliquées (`npx supabase db push --remote`, simulation `--dry-run` d'abord) ; `IA_MODE=factice` posé ; les 4 Edge Functions déployées. Le noyau métier, importé depuis `../../../noyau`, est bien embarqué : `sante` répond `ok` avec les sens des Objectifs, et les autres fonctions démarrent (refus attendus sans Repas, Profil ni session).
- Clés du projet : clés classiques (`anon`, `service_role`) et nouvelles clés (`sb_publishable_…`, `sb_secret_…`). L'app utilise la clé `anon` ; le secret Vault `cle_service` doit être la clé classique `service_role` (celle que reçoivent les Edge Functions).
- Clés classiques retirées début 2027 (annonce Supabase) : migration faite tout de suite. Les Edge Functions lisent `SUPABASE_PUBLISHABLE_KEYS` / `SUPABASE_SECRET_KEYS` (clé `default`), avec repli sur les clés classiques en local (`_shared/cles.ts`) ; `generer-rendez-vous` sans vérification JWT de la passerelle (`config.jsonc`), elle vérifie elle-même. Vérifié en ligne : fausse clé refusée par la fonction (403), clé `sb_publishable_…` acceptée. Le secret Vault `cle_service` est la clé `sb_secret_…` ; l'app utilisera la clé `sb_publishable_…`.
