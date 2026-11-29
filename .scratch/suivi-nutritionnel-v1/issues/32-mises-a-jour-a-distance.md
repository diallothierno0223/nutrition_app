# 32: Mises à jour de l'app à distance

**What to build:** Une correction ou un changement d'écran arrive sur mon téléphone en une minute, sans refaire une build de 20 minutes ni réinstaller l'APK. Une build n'est plus nécessaire que pour un nouveau module natif.

**Blocked by:** None — à faire en fin de parcours, avec la dernière build nécessaire (ex. ticket 30).

**Status:** needs-triage

- [ ] Installer et configurer `expo-updates` (version d'exécution, canal `preview` dans `app/eas.json`).
- [ ] `eas update:configure` : crée le canal sur le projet Expo (configuration du compte : accord de l'utilisateur avant).
- [ ] Une build `preview` qui embarque `expo-updates`.
- [ ] Documenter dans le README : `eas update --channel preview` pour publier, et quand une build reste nécessaire.
- [ ] Vérifier : publier un petit changement, le voir arriver au redémarrage de l'app.
