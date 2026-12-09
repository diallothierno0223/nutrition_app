# Revue multi-profils de l'app — 8 décembre 2026

Huit relecteurs ont lu tout le dépôt (branche `conception-v1`), en lecture seule et sans appeler les services en ligne : médecin lipidologue, diététicien de la cuisine ouest-africaine, chercheur (méthode et évaluation de l'IA), designer UX/UI, utilisateur (une semaine simulée), développeur, architecte et expert sécurité/vie privée.

Les points marqués ✔ ont été revérifiés à la main dans le code après la revue.

Rappel : gel des nouvelles fonctionnalités jusqu'au 28/12. Le classement ci-dessous sépare ce qui est une **correction** (faisable pendant le gel) de ce qui est une **nouvelle fonctionnalité** (après le bilan du 28).

---

## 1. Ce qui ressort chez plusieurs relecteurs

| Constat | Relevé par |
|---|---|
| Les Objectifs n'ont aucun repère pour les AGS, le sel et les fibres : le plafond le plus important pour l'HF est laissé au modèle ✔ (`prompts/estimation-objectifs.txt` ne chiffre que les sucres libres) | Médecin, diététicien |
| Les lipides sont une Plage, et la notification du soir annonce un « reste » de lipides et d'AGS : ça pousse à manger plus gras | Médecin, diététicien |
| L'app met en avant les calories, pas les AGS (gros chiffre de l'accueil, carte Semaine ouverte sur les calories) | Utilisateur, designer |
| L'indice de confiance et « À préciser » sont tout en bas de la fiche Repas, on ne les voit pas | Utilisateur, designer |
| « Relancer l'analyse » est un bouton principal qui écrase les corrections faites à la main, sans confirmation | Utilisateur, designer, développeur |
| Un jour sans saisie fait paraître la semaine meilleure (objectif hebdo = journalier × 7) | Utilisateur, médecin |
| Les Recettes du samedi sont générées sans la table FAO ni contrainte chiffrée (huile, cubes, AGS par portion) | Médecin, diététicien |
| On ne sait pas quel modèle, quelle consigne ni quel coût a produit une analyse | Chercheur, architecte |
| Données de santé exposées : dépôt GitHub public ✔ qui relie la pathologie à l'identité ; sauvegarde Android active ; liens d'export valables 7 jours | Sécurité, architecte |

---

## 2. Plan proposé, par priorité

### P0 — À faire tout de suite (exploitation, pas de code)
1. **Sauvegarde** : aucune sauvegarde automatique alors que les données sont réelles depuis le 08/12. Faire un `db dump` (schéma + données) et un export de l'app avec photos, rangés hors du PC. Puis une fois par semaine (le samedi). — *Architecte*
2. **Rendre le dépôt GitHub privé** (il est public ✔ et contient spec, README et docs qui décrivent la pathologie). — *Sécurité*
3. **Vérifier les réglages d'authentification en ligne** : mot de passe long, détection des mots de passe divulgués, MFA. — *Sécurité*
4. **Écrire une règle de migration** maintenant que les données sont réelles : dump avant `db push`, `--dry-run`, pas de `drop` sans reprise. — *Architecte*

### P1 — Consignes IA (déploiement des fonctions, ni build ni OTA)
1. `estimation-objectifs.txt` : AGS < 7 % de l'énergie par défaut en HF (ESC/EAS 2019), sel < 5 g, fibres 25-40 g. Dans le noyau, un avertissement si le plafond d'AGS dépasse 10 %. — *Médecin, diététicien*
2. Garde-fou médical dans les trois consignes : jamais de médicaments, doses ou compléments (levure de riz rouge), jamais « ce repas fait baisser le cholestérol », renvoi au médecin, jamais pousser à manger plus gras. — *Médecin*
3. `analyse-repas.txt` :
   - équivalences ménagères par défaut (c. à café d'huile 4,5 g, c. à soupe 13 g, louche 100 ml, boule de foufou/foutou 250-300 g, cube 4 g) ;
   - partie comestible : retirer os, arêtes et peau, et signaler la peau du poulet ;
   - corriger la contradiction ✔ : la consigne dit « sauce gombo vers 12 g » de lipides, la table FAO jointe dit 5,2 g. Sauces légères (gombo, baobab) 4-6 g, sauces à palme/arachide 10-25 g ;
   - guedj et yeet sont très salés (l'alias « guedj » pointe vers un poisson séché non salé) ;
   - substitutions locales : dégraisser l'huile qui surnage, arachide/colza plutôt que palme/palmiste, sardinelle et maquereau, niébé/gombo/fonio/avoine, soumbala à la place d'un cube sur deux. — *Diététicien*
4. `rendez-vous-du-samedi.txt` : huiles riches en AGI, au plus 1 cube par marmite, poisson gras ou légumineuses chaque semaine, une source de fibres solubles par jour ; si possible, joindre la table FAO. — *Médecin, diététicien*

### P2 — Corrections de l'app (mise à jour OTA)
1. Fiche Repas : confiance et « À préciser » juste sous le Total. — *Utilisateur, designer*
2. « Relancer l'analyse » : bouton secondaire, désactivé sans précision, confirmation si un Constituant a été corrigé à la main. — *Designer, développeur*
3. AGS par défaut dans la carte Semaine et à côté des calories dans le résumé du jour. — *Utilisateur*
4. Semaine : marquer « non saisi » les jours sans repas analysé. — *Utilisateur, médecin*
5. Notification du soir : plus de « reste » pour lipides et AGS, seulement les dépassements. — *Médecin*
6. Attente de l'analyse : texte « L'IA analyse ton repas… » (ou navigation immédiate vers la fiche) et photo en qualité ~0,7 au lieu de 1. — *Designer*
7. Onglet Saisie : « J'ai cuisiné » et les plats cuisinés récents au-dessus du formulaire. — *Utilisateur, designer*
8. Petites choses :
   - confirmation à la suppression d'un Constituant ;
   - chargement et erreur « Réessayer » sur l'accueil ;
   - « Repas du jour » remonté sous le résumé ;
   - libellé « AGS (graisses saturées) » ;
   - ligne fixe « Suivi alimentaire seulement ; ne remplace ni le traitement ni les bilans ». — *Designer, diététicien, médecin*

### P3 — Robustesse (OTA ou déploiement des fonctions)
1. File d'envoi : un envoi refusé définitivement (contrainte, clé étrangère, RLS) est retenté **à vie** ✔ (`app/src/synchro/envois.ts:76-78`, `Infinity`). Il faut l'abandonner et afficher l'erreur. — *Développeur*
2. Cache local : une ouverture ratée reste ratée jusqu'au changement de compte (`synchro.ts:48-53`). — *Développeur*
3. Photo orpheline quand l'insertion échoue hors ligne (deux chemins de dépôt différents). — *Développeur, sécurité*
4. Course entre l'annulation d'un envoi et le rejeu. — *Développeur*
5. `appelerOpenRouter` : envelopper les erreurs `fetch` et `json()` dans `EchecIA`. `analyser-repas` : distinguer une panne de base d'un « Repas introuvable ». — *Développeur*
6. Noyau : refuser ou corriger une réponse IA où AGS > lipides, ou des kcal à plus de 25 % de 4P + 4G + 9L. — *Diététicien*
7. Journaux des fonctions : ne plus y écrire le contenu des réponses ou des erreurs de l'IA, qui peuvent contenir des données de santé. Limite de longueur sur `description`, `precision`, les règles du médecin, et un quota quotidien d'analyses. — *Sécurité*
8. Export : liens signés valables 1 h au lieu de 7 jours. — *Sécurité*

### P4 — Demande un build
- `android.allowBackup: false` (aujourd'hui, le cache SQLite et la session partent dans la sauvegarde Google). Session dans `expo-secure-store`. À grouper avec le prochain build nécessaire. — *Sécurité*

### Mesure pendant le gel (sans code)
- Jeu d'essai de marmites pesées : viser **8 à 10** plutôt que 4-5. Peser chaque ingrédient cru (huile et cube compris), la marmite cuite et la part ; garder la photo et la phrase dictée telle quelle. — *Chercheur*
- Corriger `docs/banc-d-essai-modeles.md` : les « 5 % » du banc 36b sont une **borne optimiste**. Le banc est circulaire (les plats FAO sont calculés à partir de ces mêmes recettes), donc il ne mesure pas la précision sur de vrais plats. — *Chercheur*
- De temps en temps, peser sa part et la comparer à la quantité retenue par l'IA (l'erreur de portion est la première source d'erreur). — *Chercheur*
- Recette sur téléphone des tickets en attente (31 avec le mode avion, 36a, 36c, 37…). — *Architecte*

### Après le 28/12 (nouvelles fonctionnalités, à arbitrer au bilan)
- **Historique jour par jour.** Aujourd'hui, un repas antidaté disparaît de la vue : l'accueil ne montre que la journée en cours. — *Utilisateur (jugé critique)*
- « C'était quand ? » avant d'analyser, pour qu'un repas oublié parte sur la bonne journée. — *Utilisateur*
- **Journal biologique** (LDL-c, CT, HDL, TG, Lp(a), bilans sous statine) avec rappel des bilans et courbe LDL face aux AGS moyens : le vrai critère de jugement. — *Médecin*
- Traçabilité de chaque analyse (modèle qui a répondu, empreinte de la consigne, tokens, coût) dans une table `technique.appels_ia`, et récapitulatif du coût mensuel. — *Chercheur, architecte*
- Banc permanent sur les marmites pesées (3 répétitions, comparaison appariée, `temperature: 0`) et calibration de l'indice de confiance. — *Chercheur*
- Étalonnage personnel des ustensiles, et calcul côté code à partir des codes FAO renvoyés par l'IA. — *Diététicien*
- Cholestérol alimentaire, acides gras trans et fibres solubles, d'abord en information. — *Médecin, diététicien*
- Fusionner `conception-v1` dans `main` (41 commits d'écart) et ne déployer que depuis `main` ; CI de tests sur les PR ; découper `ia.ts` (~660 lignes) ; retirer le mode Gemini ; mettre les ADR à jour. — *Architecte, développeur*

---

## 3. Ce qui est salué

- **Méthode « marmite pesée → part »** et table FAO jointe : meilleure que la plupart des apps (diététicien). Une marmite dictée se saisit en ~5 minutes, la part suivante en 3 gestes (utilisateur).
- **AGS au centre** du Commentaire, huile de palme, palmiste, coco et karité bien distingués dans la table, sucres libres fidèles à l'OMS (médecin).
- **Indice de confiance** fondé sur ce que l'utilisateur fournit, et plafonné par le code, pas par l'IA (chercheur).
- **Noyau pur, typage strict, dates et fuseaux corrects**, erreurs de l'IA bien classées, SQL propre (`search_path = ''`, transactions). 311 tests noyau/synchro/fonctions et typecheck au vert (développeur).
- **RLS sur toutes les tables**, bucket photos cloisonné, inscription fermée, `data_collection: deny`, aucun secret dans l'historique git (sécurité).
- **Hors-ligne expliqué**, système visuel cohérent, accessibilité de base sérieuse (designer).
- **Honnêteté de la documentation** sur les limites des bancs d'essai et des sauvegardes (chercheur, architecte).

---

## 4. Avis de chaque relecteur, en une phrase

- **Médecin** : bon centrage sur les AGS, mais les Objectifs n'ont pas de repère clinique, les « restes » de lipides envoient le mauvais message, et sans suivi du LDL l'app risque de rassurer à tort.
- **Diététicien** : base saine ; les vraies pertes de justesse viennent des mesures ménagères, des os et de la peau, et d'une consigne qui contredit la table. Presque tout se corrige dans les consignes.
- **Chercheur** : le « 5 % » ne mesure pas la précision réelle ; il faut des marmites pesées et la traçabilité du modèle.
- **Designer** : l'attente de l'analyse est bloquante et muette, et le bouton principal de la fiche Repas est destructeur.
- **Utilisateur** : « Oui pour les marmites dans un mois ; mais sans revoir mes jours passés et avec une semaine jugée sur les calories, j'abandonnerai les jours de resto et d'oubli. »
- **Développeur** : noyau et base de bonne facture ; le risque est dans la file d'envoi, qui n'a aucun test.
- **Architecte** : pas de sauvegarde, `main` ne reflète pas la production, et neuf tickets attendent une recette sur téléphone.
- **Sécurité** : la base est bien cloisonnée ; le plus gros risque est le dépôt public qui relie la pathologie à l'identité, puis la sauvegarde Android et les liens d'export.
