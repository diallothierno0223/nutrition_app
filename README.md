# Suivi nutritionnel anti-cholestérol

Application Android personnelle de suivi nutritionnel. Vocabulaire : [GLOSSARY.md](GLOSSARY.md). Décisions : [docs/adr/](docs/adr/). Spec et tickets : [.scratch/suivi-nutritionnel-v1/](.scratch/suivi-nutritionnel-v1/).

## Organisation du repo

| Dossier | Contenu |
|---|---|
| `noyau/` | Noyau métier : TypeScript pur, sans I/O, partagé entre l'app et les Edge Functions. Les imports internes portent l'extension `.ts` (compatibilité Deno). |
| `supabase/` | Backend : migrations SQL, Edge Functions, configuration locale. |
| `app/` | App mobile Expo + TypeScript (Expo Router). Importe le noyau via l'alias `@noyau`. |
| `tests/backend/` | Tests d'intégration contre le Supabase local. |

## Prérequis

- Node.js (LTS ou plus récent) et Docker Desktop démarré.
- `npm install` à la racine et dans `app/`.

## Tests

Trois suites, une par frontière de test de la spec :

```powershell
npm run test:noyau
```

```powershell
npm run test:synchro
```

```powershell
npm run test:backend
```

`test:backend` demande le Supabase local et ses Edge Functions :

```powershell
npx supabase start
```

```powershell
npx supabase functions serve
```

`npm test` lance les trois suites, et `npm run typecheck` vérifie les types (dans `app/`, `npx tsc --noEmit`).

## Backend local

- `npx supabase migration up` applique les nouvelles migrations en gardant les données. `npx supabase db reset` repart de zéro (**efface aussi ton compte**).
- Les inscriptions publiques sont fermées : le compte unique se crée depuis Supabase Studio (http://127.0.0.1:54323, Authentication → Add user) ou, en production, depuis le tableau de bord Supabase.
- Les Edge Functions lisent `supabase/functions/.env` (copier `supabase/functions/.env.example`).

## IA

Toutes les demandes à l'IA passent par le port IA des Edge Functions (`supabase/functions/_shared/ia.ts`) :

- `IA_MODE=factice` : réponses prédéfinies, utilisées par les tests et pour développer sans clé.
- `IA_MODE=openrouter` : OpenRouter (ADR 0005), avec `OPENROUTER_API_KEY`. Deux listes de modèles, essayés dans l'ordre (bascule automatique sur toute erreur) : `OPENROUTER_MODELES_ANALYSE` (analyse des Repas) et `OPENROUTER_MODELES_REDACTION` (estimation des Objectifs, Rendez-vous du samedi), séparés par des virgules ; sans elles, les listes par défaut de `ia.ts`. Changer de modèle ne demande qu'un `secrets set`. Le Modèle d'IA choisi par l'utilisateur dans Réglages › Modèle d'IA (ticket 35, liste fermée de `noyau/modeles.ts`) passe en tête de chaque liste ; les secrets (ou les listes par défaut) servent alors de secours.
- `IA_MODE=gemini` : API Gemini en direct, avec `GEMINI_API_KEY` et `GEMINI_MODELE` (défaut `gemini-3.8-flash`).

**Consignes (prompts).** Le texte envoyé au modèle vit dans `prompts/`, un fichier par action (`analyse-repas.txt`, `estimation-objectifs.txt`, `rendez-vous-du-samedi.txt`, `lecture-plat-cuisine.txt`) : en-tête (quand l'action est appelée, modèles, emplacements `{{…}}` remplis par l'app), `=== CONSIGNES ===`, `=== DEMANDE ===`, `=== RÉPONSE ATTENDUE ===`. Après une modification : `npm test` (vérifie les emplacements), puis `npx supabase functions deploy`. La fonction `sante` indique en ligne le mode IA et les consignes lues.

**Clé OpenRouter.** Sur openrouter.ai : créer une clé avec une limite de dépense (budget visé : 3 € par mois), et refuser la conservation et l'entraînement sur les données dans les réglages de confidentialité. La requête l'exige aussi (`data_collection: "deny"`). En production : `npx supabase secrets set IA_MODE=openrouter OPENROUTER_API_KEY=...` (dans le terminal, jamais dans un fichier versionné).

La clé n'existe que côté serveur, jamais dans l'app. Chaque réponse de l'IA est validée par le noyau métier avant d'être enregistrée.

## Rendez-vous du samedi automatique

`pg_cron` appelle `generer-rendez-vous` chaque heure du vendredi 16 h au samedi 18 h (UTC, ce qui couvre tous les fuseaux) ; la fonction génère le Rendez-vous de chaque compte à partir de 6 h le samedi dans le fuseau de son Profil, une seule fois par semaine. En production, donner à la base l'adresse du projet et la clé secrète (une fois, dans l'éditeur SQL de Supabase). `cle_service` est la clé secrète `sb_secret_…` nommée `default` (Project Settings › API Keys) : la fonction la reconnaît parmi les clés qu'elle reçoit (`SUPABASE_SECRET_KEYS`, ou la clé classique `service_role` tant qu'elle existe, voir `supabase/functions/_shared/cles.ts`). `generer-rendez-vous` est déployée sans vérification JWT de la passerelle (`supabase/config.jsonc`), car une clé `sb_secret_…` n'est pas un JWT ; elle vérifie elle-même chaque appel :

```sql
select vault.create_secret('https://<projet>.supabase.co', 'url_projet');
select vault.create_secret('<clé secrète sb_secret_…>', 'cle_service');
```

Sans ces secrets (en local), le traitement automatique ne fait rien ; l'app génère alors le Rendez-vous à l'ouverture de l'onglet Samedi.

## Mise en ligne

Cette version de la CLI vise la base locale par défaut : préciser `--remote` pour le projet lié.

1. Lier le dépôt au projet (une fois) : `npx supabase login`, puis `npx supabase link --project-ref <identifiant>`.
2. Migrations : `npx supabase db push --remote --dry-run` pour voir la liste, puis `npx supabase db push --remote`. Jamais de `db reset`.
3. Secrets des Edge Functions : `npx supabase secrets set IA_MODE=factice` (puis les secrets de l'IA réelle).
4. Edge Functions : `npx supabase functions deploy` (toutes ; le noyau métier est embarqué).
5. Génération du samedi : secrets Vault (section précédente), avec la clé secrète `sb_secret_…`.
6. Compte : créer l'utilisateur dans Authentication › Users, puis fermer les inscriptions.
7. Maintien en activité : secrets GitHub `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY`, workflow sur `main` (voir `docs/sauvegardes.md`).

## App mobile

1. Copier `app/.env.example` en `app/.env.local` et renseigner l'URL Supabase (IP du PC sur le Wi-Fi en local) et la clé `ANON_KEY` de `npx supabase status`.
2. Construire une fois l'APK de développement dans le cloud Expo (compte Expo requis) :

   ```powershell
   cd app; npx eas-cli build --profile development --platform android
   ```

3. Installer l'APK sur le téléphone, puis lancer le serveur de développement :

   ```powershell
   cd app; npx expo start --dev-client
   ```

Une nouvelle build n'est nécessaire que lorsqu'un module natif est ajouté (Health Connect, notifications…).

### APK autonome (base en ligne)

Le profil `preview` d'`app/eas.json` embarque l'URL du projet en ligne et sa clé publique `sb_publishable_…` (publique par nature : la RLS protège les données). L'APK fonctionne sans le PC :

```powershell
cd app; npx eas-cli build --profile preview --platform android
```

### Mises à jour sans build

L'APK `preview` embarque `expo-updates` : une modification du code JavaScript ou des écrans se publie en une minute, sans refaire de build ni réinstaller l'APK. Réglages (`app/app.json`) :

- `updates.url` : serveur EAS Update du projet ; `app/eas.json` rattache le profil `preview` au canal `preview`.
- `runtimeVersion` en politique `fingerprint` : la version d'exécution est une empreinte de tout ce qui touche au natif (modules natifs et leurs versions, plugins, permissions, icônes…). Une mise à jour n'est livrée qu'aux builds de même empreinte : impossible d'envoyer du JavaScript à une APK qui n'a pas le natif correspondant. Empreinte locale : `cd app; npx expo-updates runtimeversion:resolve --platform android`.
- Au lancement, l'app vérifie s'il existe une mise à jour (`checkAutomatically: ON_LOAD`) et l'attend jusqu'à 3 secondes (`fallbackToCacheTimeout: 3000`) : la correction s'applique dès ce redémarrage. Au-delà (réseau lent, mode avion), l'app démarre sur la version déjà installée et la mise à jour téléchargée s'appliquera au lancement suivant.

**Variables `EXPO_PUBLIC_*` (point critique).** Elles sont recopiées dans le code au moment de la compilation du JavaScript, donc aussi à chaque `eas update`. Or le champ `env` d'`eas.json` ne vaut que pour les builds ; depuis le SDK 55, `eas update` exige `--environment` et n'utilise que les variables de cet environnement sur les serveurs Expo (ni `env` d'`eas.json`, ni les fichiers `.env`). Sans elles, l'app mise à jour s'arrêterait au démarrage faute d'adresse Supabase. Avant la première mise à jour, créer donc une fois les deux variables dans l'environnement `preview` du projet Expo (en texte clair : valeurs publiques, les mêmes que dans `eas.json`) :

```powershell
cd app
npx eas-cli env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value <URL du projet> --visibility plaintext
npx eas-cli env:create --environment preview --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <clé sb_publishable_…> --visibility plaintext
npx eas-cli env:list --environment preview
```

Le profil `preview` lit aussi cet environnement (`"environment": "preview"`), en plus de son `env` ; une fois les variables créées, le bloc `env` peut être retiré pour n'avoir qu'une seule source.

**Publier** (depuis `app/`, avec une APK `preview` contenant `expo-updates` déjà installée) :

```powershell
cd app; npx eas-cli update --channel preview --environment preview --message "Correction de l'écran Journal"
```

La commande affiche la version d'exécution de la mise à jour : elle doit être celle de l'APK installée (visible sur expo.dev, page de la build).

**Une build reste nécessaire** quand l'empreinte change : nouveau module natif ou mise à niveau d'un paquet natif (`npx expo install …`, montée de SDK), changement de configuration native dans `app.json` (plugins, permissions, icône, splash, nom du paquet), modification d'`eas.json` qui touche la build. `eas update` publie quand même, mais la mise à jour n'arrive pas sur l'APK actuelle : refaire `npx eas-cli build --profile preview --platform android`.

**Vérifier sur le téléphone** : fermer complètement l'app (la retirer des applications récentes), la rouvrir ; la modification apparaît. Si le réseau était lent, fermer et rouvrir une seconde fois. Sur expo.dev, la page de la mise à jour indique combien d'appareils l'ont installée.

**Revenir en arrière** :

- `npx eas-cli update:rollback` (assistant interactif) : republie la mise à jour précédente, ou revient à la version embarquée dans l'APK.
- Ou corriger le code (par exemple `git revert`) et republier avec `eas update`.

Filet de sécurité limité : si une nouvelle mise à jour plante avant l'affichage du premier écran, `expo-updates` revient de lui-même à la dernière version qui a fonctionné ; un plantage plus tardif n'est pas rattrapé.
