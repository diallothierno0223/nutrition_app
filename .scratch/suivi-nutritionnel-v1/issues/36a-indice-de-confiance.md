# 36a: Indice de confiance

**What to build:** Chaque Repas analysé affiche à quel point je peux me fier à ses chiffres : confiance haute,
moyenne ou basse, avec une raison courte (« photo seule, quantité d'huile inconnue ») et, sous haute, ce qu'il faut
préciser pour l'améliorer. Je sais alors quand appuyer sur « Préciser ».

**Blocked by:** None (can start immediately). Décisions : ticket 36.

**Status:** ready-for-agent

- [ ] L'IA rend, avec chaque analyse, un niveau (haute, moyenne, basse), une raison et, sous haute, ce qu'il faut
      préciser ; consigne : haute si les quantités sont données (ou Repas tiré d'un Plat cuisiné, ticket 36c),
      basse pour une photo seule sans quantités, l'huile des sauces comptant en premier.
- [ ] Le noyau métier valide le niveau ; l'IA factice en rend un.
- [ ] Enregistré avec le Repas (nouvelle migration), réécrit à chaque relance ; un Repas réutilisé depuis un Plat
      reprend la confiance du Repas dont le Plat est issu (haute pour un Plat cuisiné, ticket 36c).
- [ ] Affiché sur la carte du Repas (discret) et dans sa fiche (raison + quoi préciser, près du bouton « Préciser »).
- [ ] Terme « Indice de confiance » ajouté au GLOSSARY.
- [ ] Livrable par une mise à jour sans build (ticket 32) si aucune dépendance native n'est ajoutée.
