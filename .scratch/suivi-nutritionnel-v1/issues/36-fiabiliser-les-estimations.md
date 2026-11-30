# 36: Fiabiliser les estimations

**What to build:** Les valeurs nutritionnelles de mes Repas sont assez justes pour que je puisse m'y fier, surtout
les calories, les lipides, les acides gras saturés et le sel. Je sais quoi saisir (photo, texte, quantités) pour
obtenir une estimation fiable, et l'app m'aide à le faire. Si les estimations ne sont pas fiables, l'app ne sert à
rien : c'est la priorité de fond.

**Blocked by:** 28 (premier banc d'essai). Sous-ticket du 28 : il prolonge sa mesure. Le 29 (table de référence
nutritionnelle) en est probablement une pièce.

**Status:** needs-triage

## Constat (banc d'essai du 30/11/2026, `docs/banc-d-essai-modeles.md`)

- Photo seule : écarts de calories de −2 % à +78 % selon le modèle et le plat ; un modèle a inventé du riz, un œuf et
  du poulet pané sur une photo de poisson.
- Texte sans quantités : tous les modèles ont sous-estimé l'huile de palme d'une sauce de feuilles de manioc (15 à
  32 g comptés au lieu d'environ 56 g), donc les AGS de 36 à 65 %. Un repère sur l'huile des sauces ouest-africaines
  a été ajouté à la consigne le 30/11/2026, sans mesure de son effet pour l'instant.
- Seulement 4 Repas par modèle : vue d'ensemble, pas une mesure solide.

## À rechercher d'abord (skill research, sources primaires)

- [ ] Ce que dit la recherche sur l'estimation nutritionnelle par les modèles de langage et de vision : précision
      selon l'entrée (photo, texte, photo + texte, avec ou sans quantités), erreurs typiques (portions, huiles et
      sauces cachées), méthodes qui améliorent (référence d'échelle sur la photo, décomposition en ingrédients puis
      calcul par une table de composition, plusieurs photos, questions de précision…).
- [ ] Comment font les applications et les études de référence (journaux alimentaires, rappels de 24 h, méthodes
      des diététiciens) pour estimer les portions et les matières grasses de cuisson.
- [ ] L'intérêt d'une table de référence (FAO, Ciqual) où l'IA ne donne que les ingrédients et les quantités, et le
      code calcule les nutriments (lien avec le ticket 29).

## Bancs d'essai à mener ensuite

- [ ] Même plats, quatre entrées : photo seule, photo + texte, texte seul, texte avec quantités. Mesurer l'apport de
      chaque information.
- [ ] Mesurer l'effet du repère sur l'huile (sauce de feuilles de manioc, sauce gombo, mafé).
- [ ] Plus de plats (au moins 8 à 10), surtout ouest-africains et riches en huile de palme, pour des écarts
      significatifs.
- [ ] Mixes : un modèle qui reconnaît les aliments sur la photo, un autre (ou la table) qui calcule ; deux modèles
      dont on compare ou moyenne les réponses.

## Pistes produit (à trancher après la recherche)

- [ ] Inciter à décrire les quantités la première fois qu'on cuisine un plat (« 2 louches d'huile, 500 g de
      poisson ») puis le réutiliser via les Plats enregistrés.
- [ ] Questions de précision de l'IA quand l'information manque (huile, portion).
- [ ] Afficher un indice de confiance de l'estimation.

## Critères d'acceptation (à préciser après la recherche)

- [ ] Un objectif chiffré d'écart (par exemple calories et AGS à ±15 % sur le jeu de référence) et la méthode qui
      l'atteint.
