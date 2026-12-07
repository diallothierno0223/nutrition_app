# 32: Mises à jour de l'app à distance

**What to build:** Une correction ou un changement d'écran arrive sur mon téléphone en une minute, sans refaire une build de 20 minutes ni réinstaller l'APK. Une build n'est plus nécessaire que pour un nouveau module natif.

**Blocked by:** None — à faire en fin de parcours, avec la dernière build nécessaire (ex. ticket 30).

**Status:** done (mises à jour sans build vérifiées sur le téléphone le 7 décembre 2026 : Plats cuisinés reçus sans réinstaller)

- [x] Installer et configurer `expo-updates` (version d'exécution, canal `preview` dans `app/eas.json`).
- [x] `eas update:configure` : la doc actuelle indique qu'il ne modifie que des fichiers locaux (`runtimeVersion`, `updates.url` dans `app.json`, `channel` dans `eas.json`) ; fait à la main. Le canal est créé côté Expo par la première build ou le premier `eas update --channel preview`.
- [x] Variables `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_ANON_KEY` dans l'environnement EAS `preview` (`eas env:create`, voir README) : sans elles, une mise à jour perdrait l'adresse Supabase.
- [x] Une build `preview` qui embarque `expo-updates`.
- [x] Documenter dans le README : `eas update --channel preview` pour publier, et quand une build reste nécessaire.
- [x] Vérifier : publier un petit changement, le voir arriver au redémarrage de l'app.

## Avancement

- 7 décembre 2026 : `expo-updates` ~58.0.23 installé. `runtimeVersion` en politique `fingerprint` (plutôt qu'`appVersion` : la version de l'app reste `1.0.0` et rien ne force à l'augmenter quand le natif change ; l'empreinte change d'elle-même, au prix d'une build à chaque changement natif). Vérification au lancement `ON_LOAD` avec attente de 3 s (`fallbackToCacheTimeout: 3000`) pour appliquer la correction dès le redémarrage ; par défaut (0) elle ne s'appliquerait qu'au lancement suivant. Profil `preview` : `channel` et `environment` à `preview`. `tsc`, `expo export` Android et calcul de l'empreinte passent.
- Sources (docs.expo.dev, consultées le 7 décembre 2026) : `eas-update/getting-started` (17 nov. 2026), `eas-update/runtime-versions` (2 nov.), `versions/latest/sdk/updates` (SDK 58), `eas/environment-variables/usage` (24 nov.), `eas/environment-variables/faq` (2 nov.), `eas/json` (3 nov.), `eas-update/rollbacks` (2 nov.), `eas-update/error-recovery` (30 nov.).

## Premier envoi (7 décembre 2026)

Variables EAS `preview` créées, build `6e66a4d5` (empreinte `27a0ec64…`), première mise à jour sans build `dc9e8bda`
(ticket 36a) publiée sur le canal preview avec la même empreinte. Reste : confirmer sur le téléphone qu'elle arrive après
fermeture et réouverture de l'app.
