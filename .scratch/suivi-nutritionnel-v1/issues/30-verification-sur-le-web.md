# 30: Vérifier un Repas sur le web

**What to build:** Pour un plat inconnu ou un produit de marque, j'appuie sur « Vérifier sur le web » dans la fiche du Repas : l'IA relance l'analyse en s'aidant d'une recherche web limitée. Jamais automatiquement : le coût reste maîtrisé (1 à 2 centimes par appui).

**Blocked by:** 27

**Status:** ready-for-human (code fait le 1er décembre 2026 ; reste la mise en ligne et l'essai sur le téléphone après la prochaine build)

## Décisions (1er décembre 2026)

- **Outil serveur `openrouter:web_search`** (le plugin `web` prévu au départ est déprécié dans la documentation
  OpenRouter) : moteur Exa, une recherche au plus (`max_uses: 1`), 3 résultats. La sonde
  `scripts/sonde-recherche-web.ts` a vérifié qu'il marche avec le schéma JSON strict : sur un Danette chocolat, les
  valeurs officielles de Danone sont retrouvées, pour environ 0,014 $ et 10 s avec gpt-6.1-terra (le plugin donne le
  même résultat).
- **Sources à la fin du Commentaire**, sous « Sources : », une par ligne (« - titre : adresse »), ajoutées par le
  serveur à partir des citations d'OpenRouter (jamais recopiées par le modèle). Pas de colonne à part : l'app rend
  cliquables les adresses du Commentaire.
- **Précision reprise** : le bouton enregistre puis envoie ce qui est écrit dans le champ de précision.
- **Plafond : 10 vérifications par utilisateur sur 24 heures glissantes**, comptées côté serveur (table
  `technique.verifications_web`, fonction `reserver_verification_web()`), message clair au-delà (HTTP 429). Un refus
  ne touche pas au Repas.

## Travail

- [x] Bouton « Vérifier sur le web » sur la fiche d'un Repas analysé (et d'un Repas dont l'analyse a échoué).
- [x] Relance de l'analyse avec la recherche web, 3 résultats, sur la liste de modèles d'analyse ; la précision éventuelle de l'utilisateur est reprise.
- [x] Le Commentaire cite les sources utilisées (titre ou site, et lien cliquable), pour que je puisse juger.
- [x] Garde-fou : nombre de vérifications web par jour plafonné côté serveur (10 sur 24 heures), avec un message clair au-delà.
- [x] Jamais de recherche web dans les analyses automatiques, l'estimation des Objectifs ou le Rendez-vous du samedi.
- [ ] Mise en ligne : migration `verifications_web` (`db push`) et fonction `analyser-repas` déployée.
- [ ] Essai sur le téléphone après la prochaine build (avec les tickets 33 et 35) : un produit de marque, les liens
      qui s'ouvrent, le message au-delà de 10.
