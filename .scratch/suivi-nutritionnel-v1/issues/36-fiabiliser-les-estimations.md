# 36: Fiabiliser les estimations

**What to build:** Les valeurs nutritionnelles de mes Repas sont assez justes pour que je puisse m'y fier, surtout
les calories, les lipides, les acides gras saturés et le sel. Je sais quoi saisir (photo, texte, quantités) pour
obtenir une estimation fiable, et l'app m'aide à le faire. Si les estimations ne sont pas fiables, l'app ne sert à
rien : c'est la priorité de fond.

**Blocked by:** 28 (premier banc d'essai). Sous-ticket du 28 : il prolonge sa mesure. Le 29 (table de référence
nutritionnelle) en est probablement une pièce.

**Status:** ready-for-human (36a, 36b, 36c et 37 en ligne ; reste le jeu d'essai permanent : 4 ou 5 marmites pesées)

## Constat (banc d'essai du 30/11/2026, `docs/banc-d-essai-modeles.md`)

- Photo seule : écarts de calories de −2 % à +78 % selon le modèle et le plat ; un modèle a inventé du riz, un œuf et
  du poulet pané sur une photo de poisson.
- Texte sans quantités : tous les modèles ont sous-estimé l'huile de palme d'une sauce de feuilles de manioc (15 à
  32 g comptés au lieu d'environ 56 g), donc les AGS de 36 à 65 %. Un repère sur l'huile des sauces ouest-africaines
  a été ajouté à la consigne le 30/11/2026, sans mesure de son effet pour l'instant.
- Seulement 4 Repas par modèle : vue d'ensemble, pas une mesure solide.

## À rechercher d'abord (skill research, sources primaires)

- [x] Ce que dit la recherche sur l'estimation nutritionnelle par les modèles de langage et de vision : précision
      selon l'entrée (photo, texte, photo + texte, avec ou sans quantités), erreurs typiques (portions, huiles et
      sauces cachées), méthodes qui améliorent (référence d'échelle sur la photo, décomposition en ingrédients puis
      calcul par une table de composition, plusieurs photos, questions de précision…).
- [x] Comment font les applications et les études de référence (journaux alimentaires, rappels de 24 h, méthodes
      des diététiciens) pour estimer les portions et les matières grasses de cuisson.
- [x] L'intérêt d'une table de référence (FAO, Ciqual) où l'IA ne donne que les ingrédients et les quantités, et le
      code calcule les nutriments (lien avec le ticket 29).

## Bancs d'essai à mener ensuite

- [ ] Même plats, quatre entrées : photo seule, photo + texte, texte seul, texte avec quantités. Mesurer l'apport de
      chaque information.
- [x] Mesurer l'effet du repère sur l'huile (sauce de feuilles de manioc, sauce gombo, mafé).
- [x] Plus de plats (au moins 8 à 10), surtout ouest-africains et riches en huile de palme, pour des écarts
      significatifs.
- [x] Abandonné au grill du 7 décembre 2026 (aucune preuve, coût double). Mixes : un modèle qui reconnaît les aliments sur la photo, un autre (ou la table) qui calcule ; deux modèles
      dont on compare ou moyenne les réponses.

## Pistes produit (à trancher après la recherche)

- [x] Inciter à décrire les quantités la première fois qu'on cuisine un plat (« 2 louches d'huile, 500 g de
      poisson ») puis le réutiliser via les Plats enregistrés.
- [x] Questions de précision de l'IA quand l'information manque (huile, portion).
- [x] Afficher un indice de confiance de l'estimation.

## Critères d'acceptation (à préciser après la recherche)

- [x] Un objectif chiffré d'écart (par exemple calories et AGS à ±15 % sur le jeu de référence) et la méthode qui
      l'atteint.

## Décisions (grill du 7 décembre 2026)

Recherche : `docs/fiabilite-des-estimations.md`. Table : `docs/table-de-reference.md` (ticket 29).

- **Objectif chiffré** : pour un Repas tiré d'un Plat cuisiné ou décrit avec ses quantités, calories à ±15 % (écart
  absolu moyen), lipides et AGS à ±20 %. Photo seule : pas d'objectif de précision ; l'Indice de confiance prévient.
- **Piste retenue : les Plats cuisinés** (36c). On note ce qu'on a mis dans la marmite, en grammes pesés, sans nombre
  de parts (on ne le connaît pas à l'avance). La première fois qu'on en mange, on pèse sa part ; ce Repas devient un
  Plat réutilisé ensuite avec le Coefficient de portion (déjà en place).
- **Poids de la marmite cuite** : champ facultatif (rempli → confiance haute ; vide → l'IA estime l'évaporation,
  confiance moyenne). Facultatif parce qu'on ne peut pas toujours peser le récipient.
- **Calcul** : l'IA estime toujours les nutriments, avec la table FAO comme référence dans la consigne, pour les Plats
  cuisinés **et** chaque Repas ordinaire (environ +0,6 centime par appel), si le banc d'essai de 36b montre qu'elle
  aide ; sinon, Plats cuisinés seulement.
- **Unités** : l'IA convertit louches et cuillères ; en pratique, l'utilisateur pèse en grammes. Pas d'étalonnage
  des ustensiles.
- **Indice de confiance** (36a) : haute, moyenne ou basse, avec une raison courte et ce qu'il faut préciser pour
  l'améliorer. Il remplace un écran de questions de précision : le bouton « Préciser » existant suffit.
- **Jeu d'essai permanent** : 4 ou 5 marmites pesées par l'utilisateur au fil des semaines (ingrédients, poids cuit,
  part pesée, photo), pour vérifier l'objectif et tester les futurs modèles.
- **Abandonné** : deux modèles qui se corrigent (aucune preuve, coût double) ; étalonnage des ustensiles.
- **Reporté au banc d'essai de 36b** : la réflexion « moyenne » comme variante.

## Découpage

- [x] 36a : Indice de confiance (`36a-indice-de-confiance.md`).
- [x] 36b : Table FAO dans la consigne, après banc d'essai (`36b-table-fao-dans-la-consigne.md`).
- [x] 36c : Plats cuisinés (`36c-plats-cuisines.md`).
- [ ] Jeu d'essai permanent constitué (4 ou 5 marmites pesées) et objectif vérifié dessus.
