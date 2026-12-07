// Plats cuisinés (ticket 36c) : ce qu'on a mis dans la marmite, en grammes pesés surtout, et le poids de la marmite
// cuite quand on a pu la peser. Une part se décrit ensuite depuis le Plat cuisiné : l'IA l'estime d'après la marmite.
import type { IndiceDeConfiance } from "./analyse.ts";
import { estUneJourneeValide } from "./journee.ts";
import type { Constituant } from "./repas.ts";
import { ajouterJours } from "./semaine.ts";

/** Un ingrédient mis dans la marmite, avec sa quantité telle que saisie (« 800 g », « 3 louches »). */
export type IngredientDePlatCuisine = { nom: string; quantite: string };

/** Un Plat cuisiné : nom, date de cuisson, poids de la marmite cuite (null s'il n'a pas été pesé) et ingrédients. */
export type PlatCuisine = {
  nom: string;
  cuisine_le: string;
  poids_cuit_g: number | null;
  ingredients: IngredientDePlatCuisine[];
};

/** Les plats cuisinés il y a au plus ce nombre de jours sont en tête de la Saisie ; les autres, sous « Plus ancien ». */
export const JOURS_DES_PLATS_CUISINES_RECENTS = 14;

/** Les Plats cuisinés récents (14 jours au plus, ou datés dans le futur) puis les plus anciens, chacun du plus récent au plus ancien. */
export function classerPlatsCuisines<P extends { cuisine_le: string }>(
  plats: readonly P[],
  aujourdhui: string,
): { recents: P[]; plusAnciens: P[] } {
  const limite = ajouterJours(aujourdhui, -JOURS_DES_PLATS_CUISINES_RECENTS);
  const tries = [...plats].sort((a, b) => b.cuisine_le.localeCompare(a.cuisine_le));
  return {
    recents: tries.filter((p) => p.cuisine_le >= limite),
    plusAnciens: tries.filter((p) => p.cuisine_le < limite),
  };
}

/**
 * « Je l'ai cuisinée » : les ingrédients d'une Recette pour toutes ses portions, en texte à corriger (« 30 ml
 * (2 c. à soupe) »), sans séparateur de milliers pour rester facile à corriger.
 */
export function ingredientsDeLaRecette(recette: { ingredients: readonly Constituant[] }): IngredientDePlatCuisine[] {
  return recette.ingredients.map((i) => {
    const equivalent = i.equivalent_cuisine.trim();
    const nombre = String(Math.round(i.quantite * 10) / 10).replace(".", ",");
    return { nom: i.nom, quantite: `${nombre} ${i.unite}${equivalent ? ` (${equivalent})` : ""}` };
  });
}

/** Ce que l'écran « J'ai cuisiné » transmet : les champs tels que tapés. */
export type PlatCuisineSaisi = {
  nom: string;
  cuisineLe: string;
  /** Le poids de la marmite cuite en grammes, ou vide (facultatif). */
  poidsCuit: string;
  ingredients: readonly IngredientDePlatCuisine[];
};

/**
 * Lit la saisie d'un Plat cuisiné : textes nettoyés, lignes d'ingrédient vides ignorées. Lève une erreur au message
 * affichable si quelque chose manque.
 */
export function lirePlatCuisineSaisi(saisie: PlatCuisineSaisi): PlatCuisine {
  const nom = saisie.nom.trim();
  if (!nom) throw new Error("Donne un nom au plat cuisiné.");
  if (!estUneJourneeValide(saisie.cuisineLe)) throw new Error("Choisis la date de cuisson.");

  const ingredients = saisie.ingredients
    .map((i) => ({ nom: i.nom.trim(), quantite: i.quantite.trim() }))
    .filter((i) => i.nom || i.quantite);
  for (const i of ingredients) {
    if (!i.quantite) throw new Error(`Indique la quantité de « ${i.nom} ».`);
    if (!i.nom) throw new Error(`Nomme l'ingrédient de « ${i.quantite} ».`);
  }
  if (ingredients.length === 0) throw new Error("Ajoute au moins un ingrédient.");

  const texte = saisie.poidsCuit.trim().replace(",", ".");
  const poids = texte === "" ? null : Number(texte);
  if (poids !== null && !(Number.isFinite(poids) && poids > 0)) {
    throw new Error("Le poids de la marmite cuite doit être un nombre de grammes positif.");
  }
  return { nom, cuisine_le: saisie.cuisineLe, poids_cuit_g: poids, ingredients };
}

/** La description du Repas d'une part : « Mafé : 300 g de sauce. En plus : 150 g de riz cuit à part ». */
export function descriptionDeLaPart(nomDuPlat: string, part: string, enPlus: string): string {
  const base = `${nomDuPlat.trim()} : ${part.trim()}`;
  return enPlus.trim() ? `${base}. En plus : ${enPlus.trim()}` : base;
}

/**
 * Sans le poids de la marmite cuite, l'IA estime l'évaporation : la confiance d'une part de Plat cuisiné ne dépasse
 * pas moyenne, quoi qu'en dise le modèle. Hors Plat cuisiné, ou avec le poids cuit, l'Indice reste celui de l'IA.
 */
export function plafonnerLaConfiance(
  confiance: IndiceDeConfiance,
  platCuisine: Pick<PlatCuisine, "poids_cuit_g"> | null,
): IndiceDeConfiance {
  if (!platCuisine || platCuisine.poids_cuit_g !== null || confiance.niveau !== "haute") return confiance;
  return {
    niveau: "moyenne",
    raison: "Poids de la marmite cuite inconnu : évaporation estimée.",
    a_preciser: "Le poids de la marmite cuite.",
  };
}
