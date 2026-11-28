# Sauvegardes

Vérifié le 27 novembre 2026 sur la [page des tarifs](https://supabase.com/pricing) et la
[documentation des sauvegardes](https://supabase.com/docs/guides/platform/backups) de Supabase.

## Ce que fait Supabase sur l'offre gratuite

- **Aucune sauvegarde automatique.** Les sauvegardes quotidiennes sont réservées aux offres payantes (7 jours de
  rétention en Pro, 14 en Team). Pas de restauration à un instant donné (PITR, option payante).
- **Les fichiers Storage ne sont jamais dans les sauvegardes**, quelle que soit l'offre : les photos des Repas
  (bucket `photos-repas`) ne sont couvertes par rien.
- **Un projet gratuit est mis en pause après une semaine sans activité** sur sa base
  ([documentation](https://supabase.com/docs/guides/platform/free-project-pausing), vérifiée le 28 novembre 2026 :
  « quelques requêtes par jour » suffisent ; Supabase prévient par e-mail avant la pause, et un projet en pause se
  restaure depuis le tableau de bord pendant un an). Voir « Maintien en activité » ci-dessous.
- La documentation recommande aux projets gratuits d'exporter régulièrement leurs données (`supabase db dump`) et
  d'en garder une copie ailleurs.

## Ce que fait l'app

- **Réglages › Données › Exporter mes données** : un ZIP avec un CSV par table (séparateur `;`, UTF-8), enregistré
  via la feuille de partage Android (téléphone, Drive…).
- **Photos** : avec « Inclure les photos » (activé par défaut), elles sont copiées dans le dossier `photos/` du ZIP,
  nommées par Journée et Repas. Sans cette option, `photos.csv` donne seulement un lien valable 7 jours pour chacune.
  Une photo supprimée dans l'app (avec son Repas) disparaît des exports suivants ; les ZIP déjà enregistrés la
  gardent. Garder plusieurs exports successifs revient donc à garder un historique.
- **Rappel mensuel** : une notification locale le 1er de chaque mois (10 h par défaut), réglable et désactivable dans
  Réglages › Notifications.

## Copie complète, depuis le PC

Pour une copie restaurable de la base (schéma et données), en plus de l'export de l'app :

```powershell
npx supabase db dump --linked -f sauvegarde-schema.sql
npx supabase db dump --linked --data-only -f sauvegarde-donnees.sql
```

## Maintien en activité

Le workflow GitHub `Maintien en activité` (`.github/workflows/maintien-en-activite.yml`) appelle trois fois par jour la
fonction `ping()` de la base avec la clé publique. `ping()` écrit l'heure de l'appel dans une table technique
(schéma `technique`, hors de l'API et de l'Export) et renvoie cette heure : rien de personnel. Ce contournement
n'est pas garanti par Supabase (seule une offre payante l'est) ; trois écritures par jour correspondent aux
« quelques requêtes par jour » que cite la documentation.

- **Secrets du dépôt** (Settings › Secrets and variables › Actions) : `SUPABASE_URL` (l'adresse du projet) et
  `SUPABASE_PUBLISHABLE_KEY` (la clé `sb_publishable_…`). Jamais la clé secrète.
- **Branche** : GitHub ne lance les workflows planifiés que depuis la branche par défaut (`main`) ; tant que le
  workflow n'y est pas, il ne tourne pas.
- **Dépôt public** : GitHub désactive les workflows planifiés après 60 jours sans activité sur le dépôt (commit,
  etc.), avec un e-mail avant. Le réactiver dans l'onglet Actions si besoin.
- **En cas d'échec** (projet en pause, clé changée), le workflow échoue et GitHub envoie un e-mail. Il se lance
  aussi à la main : onglet Actions › Maintien en activité › Run workflow.
