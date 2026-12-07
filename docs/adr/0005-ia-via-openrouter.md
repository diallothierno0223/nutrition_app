# L'IA passe par OpenRouter, avec une liste de modèles par tâche

Les appels à l'IA passent par OpenRouter plutôt que par l'API d'un seul fournisseur. Chaque tâche a sa liste de modèles, essayés dans l'ordre : si le premier est surchargé, en panne ou limité, OpenRouter bascule sur le suivant, et seul le modèle qui a répondu est facturé. L'analyse des Repas (environ 150 par mois) utilise des modèles intermédiaires rapides ; l'estimation des Objectifs et le Rendez-vous du samedi (quelques appels par mois), des modèles plus puissants, pour un budget visé d'environ 3 € par mois. Nous avons écarté l'appel direct à Gemini, qui laissait l'app sans repli en cas de panne, et les modèles gratuits, limités en volume et dont certains fournisseurs conservent les données.

## Conséquences

- Les requêtes imposent un schéma JSON strict, seulement auprès de fournisseurs qui l'appliquent (`require_parameters`) et qui ne conservent pas les données (`data_collection: "deny"`) : les photos et les repas touchent à la santé. Le noyau métier valide toujours la réponse.
- Les listes de modèles sont des secrets des Edge Functions : en changer ne demande pas de redéploiement. Le choix est à confirmer par un banc d'essai (ticket 28).
- L'utilisateur peut choisir, dans les Réglages, le Modèle d'IA de l'analyse et celui de la rédaction (ticket 35), parmi une liste fermée du noyau métier (`noyau/modeles.ts`, prix figés à leur date de relevé) : le serveur ignore tout autre identifiant. Le modèle choisi passe en tête ; la liste du secret, ou la liste par défaut, reste le secours. Ajouter un modèle à la liste demande une build et un déploiement des fonctions.
- Les consignes vivent dans `prompts/`, un fichier texte par action, lisible et modifiable par l'utilisateur, seule source du texte envoyé au modèle.
