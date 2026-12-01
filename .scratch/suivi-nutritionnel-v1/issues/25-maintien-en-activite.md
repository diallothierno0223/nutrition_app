# 25: Maintien en activité du projet Supabase

**What to build:** Le projet Supabase gratuit n'est jamais mis en pause, même si je n'ouvre pas l'app pendant plus d'une semaine (vacances, téléphone perdu…). Une requête automatique, une fois par jour, suffit à le garder actif.

**Blocked by:** 31 (le vrai projet Supabase doit exister).

**Status:** done (secrets GitHub en place, workflow sur `main`, premier lancement réussi le 30/11/2026)

Contexte (`docs/sauvegardes.md`) : un projet gratuit est mis en pause après une semaine sans activité. Vérifié le 28/11/2026 : la documentation parle d'« activité de la base » et de « quelques requêtes par jour », sans dire si les tâches `pg_cron` internes comptent ; on ne compte donc pas sur elles.

- [x] Vérifier dans la documentation Supabase ce qui compte comme « activité » (requête REST ? Edge Function ? connexion à la base ?).
- [x] Une tâche planifiée hors de Supabase : workflow GitHub Actions (`schedule`) sur le dépôt. Finalement trois appels par jour (« quelques requêtes par jour ») et une écriture d'horodatage plutôt qu'une simple lecture (réputée compter plus sûrement).
- [x] Clé utilisée : la clé publique (anon) et une lecture autorisée sans compte (ex. une fonction `ping()` dédiée qui ne renvoie rien de personnel). Jamais la clé service dans le dépôt : secrets GitHub uniquement.
- [x] Le workflow échoue visiblement (e-mail GitHub) si le projet ne répond pas.
- [x] Documenter dans le README et `docs/sauvegardes.md`.
